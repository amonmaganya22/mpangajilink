import { NextResponse } from "next/server";
import { LeaseStatus, PaymentMethod, Prisma } from "@prisma/client";
import { z } from "zod";
import { getAuthenticatedUserId } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

function periodForApi(value: Date) {
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthsInLease(startDate: Date, endDate: Date) {
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate < startDate) return 1;
  let months =
    (endDate.getUTCFullYear() - startDate.getUTCFullYear()) * 12
    + (endDate.getUTCMonth() - startDate.getUTCMonth());
  if (endDate.getUTCDate() < startDate.getUTCDate()) months -= 1;
  return Math.max(1, months);
}

const paymentSchema = z.object({
  leaseId: z.string().min(1),
  method: z.nativeEnum(PaymentMethod),
  reference: z.string().trim().max(120).optional(),
  paidAt: z.coerce.date(),
  period: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  monthsPaid: z.number().int().min(1).max(120).optional(),
  amountPaid: z.number().int().positive().optional(),
});

export async function GET() {
  const ownerId = await getAuthenticatedUserId();
  if (!ownerId) {
    return NextResponse.json({ error: "Ingia kwanza ili kuona malipo." }, { status: 401 });
  }

  const payments = await prisma.payment.findMany({
    where: { lease: { tenant: { ownerId } } },
    include: {
      lease: {
        include: {
          tenant: { select: { id: true, name: true } },
          room: { include: { building: { select: { id: true, name: true } } } },
        },
      },
    },
    orderBy: { paidAt: "desc" },
  });

  return NextResponse.json({ payments });
}

export async function POST(request: Request) {
  const ownerId = await getAuthenticatedUserId();
  if (!ownerId) {
    return NextResponse.json({ error: "Ingia kwanza ili kurekodi malipo." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Taarifa zilizotumwa si sahihi." }, { status: 400 });
  }

  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Taarifa za malipo hazijakidhi masharti." }, { status: 400 });
  }

  const { leaseId, method, reference, paidAt, period: billingPeriod, monthsPaid: requestedMonths, amountPaid } = parsed.data;
  const [billingYear, billingMonth] = billingPeriod?.split("-").map(Number) ?? [];
  const startPeriod = billingPeriod && billingYear && billingMonth
    ? new Date(Date.UTC(billingYear, billingMonth - 1, 1))
    : new Date(Date.UTC(paidAt.getUTCFullYear(), paidAt.getUTCMonth(), 1));

  try {
    const lease = await prisma.lease.findFirst({
      where: {
        id: leaseId,
        status: LeaseStatus.ACTIVE,
        tenant: { ownerId },
      },
      select: { id: true, monthlyRent: true, startDate: true, endDate: true },
    });
    if (!lease) {
      return NextResponse.json({ error: "Mkataba haupatikani kwenye akaunti yako." }, { status: 404 });
    }

    const leaseMonthCount = monthsInLease(lease.startDate, lease.endDate);
    const calculatedMonths = amountPaid ? Math.floor(amountPaid / lease.monthlyRent) : 1;
    const monthsPaid = Math.min(leaseMonthCount, requestedMonths ?? calculatedMonths);
    if (monthsPaid < 1) {
      return NextResponse.json({ error: "Kiasi kilicholipwa hakitoshi kodi ya mwezi mmoja." }, { status: 400 });
    }

    const endPeriod = new Date(Date.UTC(startPeriod.getUTCFullYear(), startPeriod.getUTCMonth() + monthsPaid - 1, 1));
    const leaseStartPeriod = new Date(Date.UTC(lease.startDate.getUTCFullYear(), lease.startDate.getUTCMonth(), 1));
    const leaseEndPeriod = new Date(Date.UTC(lease.endDate.getUTCFullYear(), lease.endDate.getUTCMonth(), 1));
    if (startPeriod < leaseStartPeriod || endPeriod > leaseEndPeriod) {
      return NextResponse.json({ error: "Miezi ya malipo lazima iwe ndani ya muda wa mkataba." }, { status: 400 });
    }

    const submittedAmount = amountPaid ?? (monthsPaid * lease.monthlyRent);
    let remainingAmount = submittedAmount;
    const payments = Array.from({ length: monthsPaid }, (_, index) => {
      const period = new Date(Date.UTC(startPeriod.getUTCFullYear(), startPeriod.getUTCMonth() + index, 1));
      const allocatedAmount = Math.min(lease.monthlyRent, remainingAmount);
      remainingAmount = Math.max(0, remainingAmount - allocatedAmount);
      return {
        leaseId: lease.id,
        period,
        amount: allocatedAmount,
        method,
        reference: reference || null,
        paidAt,
      };
    }).filter((payment) => payment.amount > 0);

    await prisma.payment.createMany({ data: payments, skipDuplicates: true });

    return NextResponse.json({ payments, monthsPaid, startPeriod: periodForApi(startPeriod), endPeriod: periodForApi(payments.length ? payments[payments.length - 1].period : startPeriod) }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Malipo ya kodi ya mwezi huo tayari yamerekodiwa." }, { status: 409 });
    }

    console.error("Failed to record payment:", error);
    return NextResponse.json({ error: "Imeshindikana kuhifadhi malipo." }, { status: 500 });
  }
}
