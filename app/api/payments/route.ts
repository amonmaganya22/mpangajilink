import { NextResponse } from "next/server";
import { LeaseStatus, PaymentMethod, Prisma, UserRole } from "@prisma/client";
import { z } from "zod";
import { getAuthenticatedUserId } from "@/lib/api-auth";
import { getLeaseRentPeriods, monthKey, periodPaid } from "@/lib/rent-periods";
import { prisma } from "@/lib/prisma";

const paymentSchema = z.object({
  leaseId: z.string().min(1),
  method: z.nativeEnum(PaymentMethod),
  reference: z.string().trim().max(120).optional(),
  paidAt: z.coerce.date(),
  period: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  monthsPaid: z.number().int().min(1).max(120).optional(),
  amountPaid: z.number().int().positive(),
});

export async function GET() {
  const ownerId = await getAuthenticatedUserId(UserRole.LANDLORD);
  if (!ownerId) {
    return NextResponse.json({ error: "Ingia kwanza ili kuona malipo." }, { status: 401 });
  }

  const payments = await prisma.payment.findMany({
    where: { lease: { tenant: { ownerId } } },
    include: {
      receipt: { select: { id: true, amount: true } },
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
  const ownerId = await getAuthenticatedUserId(UserRole.LANDLORD);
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

  const { leaseId, method, reference, paidAt, period: requestedPeriod, monthsPaid, amountPaid } = parsed.data;
  const cleanReference = reference?.trim() || null;

  try {
    const result = await prisma.$transaction(async (transaction) => {
      const lease = await transaction.lease.findFirst({
        where: {
          id: leaseId,
          status: LeaseStatus.ACTIVE,
          tenant: { ownerId },
        },
        include: { payments: { select: { period: true, amount: true, method: true, reference: true, paidAt: true } } },
      });
      if (!lease) return { kind: "not-found" as const };

      if (cleanReference) {
        const [existingReceipt, legacyPayment] = await Promise.all([
          transaction.paymentReceipt.findUnique({
            where: { leaseId_reference: { leaseId, reference: cleanReference } },
            select: { id: true },
          }),
          transaction.payment.findFirst({
            where: { leaseId, receiptId: null, reference: cleanReference },
            select: { id: true },
          }),
        ]);
        if (existingReceipt || legacyPayment) return { kind: "duplicate-reference" as const };
      }

      const periods = getLeaseRentPeriods(lease.startDate, lease.endDate);
      if (periods.length === 0) return { kind: "invalid-lease-dates" as const };

      const firstUnpaid = periods.find((item) => periodPaid(item, lease.payments) < lease.monthlyRent);
      if (!firstUnpaid) return { kind: "fully-paid" as const };

      const selectedPeriod = requestedPeriod
        ? periods.find((item) => item.key === requestedPeriod)
        : firstUnpaid;
      if (!selectedPeriod) return { kind: "period-outside-lease" as const };
      if (periodPaid(selectedPeriod, lease.payments) >= lease.monthlyRent) {
        return { kind: "selected-periods-paid" as const };
      }

      const totalContractRent = lease.monthlyRent * periods.length;
      const paidTotal = lease.payments.reduce((total, payment) => total + payment.amount, 0);
      const contractBalance = Math.max(0, totalContractRent - paidTotal);
      if (amountPaid > contractBalance) return { kind: "amount-over-contract-balance" as const };

      let remainingAmount = amountPaid;
      const allocationPeriods = periods
        .slice(periods.findIndex((item) => item.key === selectedPeriod.key))
        .slice(0, monthsPaid ?? periods.length);
      const allocations: { period: Date; amount: number }[] = [];

      for (const rentPeriod of allocationPeriods) {
        if (remainingAmount === 0) break;
        const alreadyPaid = periodPaid(rentPeriod, lease.payments);
        const outstanding = Math.max(0, lease.monthlyRent - alreadyPaid);
        const allocatedAmount = Math.min(outstanding, remainingAmount);
        if (allocatedAmount > 0) {
          allocations.push({ period: rentPeriod.dueDate, amount: allocatedAmount });
          remainingAmount -= allocatedAmount;
        }
      }

      if (remainingAmount > 0) return { kind: "amount-exceeds-selected-periods" as const };
      if (allocations.length === 0) return { kind: "selected-periods-paid" as const };

      const receipt = await transaction.paymentReceipt.create({
        data: {
          leaseId: lease.id,
          amount: amountPaid,
          method,
          reference: cleanReference,
          paidAt,
        },
        select: { id: true, amount: true, method: true, reference: true, paidAt: true },
      });
      await transaction.payment.createMany({
        data: allocations.map((allocation) => ({
          leaseId: lease.id,
          period: allocation.period,
          amount: allocation.amount,
          method,
          reference: cleanReference,
          paidAt,
          receiptId: receipt.id,
        })),
      });
      return { kind: "created" as const, receipt, allocations };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (result.kind === "not-found") {
      return NextResponse.json({ error: "Mkataba haupatikani kwenye akaunti yako." }, { status: 404 });
    }
    if (result.kind === "duplicate-reference") {
      return NextResponse.json({ error: "Namba hii ya muamala imesharekodiwa kwa mkataba huu." }, { status: 409 });
    }
    if (result.kind === "invalid-lease-dates") {
      return NextResponse.json({ error: "Tarehe za mkataba si sahihi." }, { status: 409 });
    }
    if (result.kind === "fully-paid" || result.kind === "selected-periods-paid") {
      return NextResponse.json({ error: "Hakuna salio la kodi katika vipindi vilivyochaguliwa." }, { status: 409 });
    }
    if (result.kind === "period-outside-lease") {
      return NextResponse.json({ error: "Mwezi uliochaguliwa uko nje ya muda wa mkataba." }, { status: 400 });
    }
    if (result.kind === "amount-over-contract-balance") {
      return NextResponse.json({ error: "Kiasi kinazidi salio la mkataba." }, { status: 400 });
    }
    if (result.kind === "amount-exceeds-selected-periods") {
      return NextResponse.json({ error: "Kiasi kinazidi salio la miezi iliyochaguliwa. Ongeza miezi inayolipiwa au punguza kiasi." }, { status: 400 });
    }

    return NextResponse.json({
      receipt: {
        ...result.receipt,
        receiptNumber: `MLR-${result.receipt.id.toUpperCase()}`,
      },
      allocations: result.allocations.map((allocation) => ({
        period: allocation.period,
        amount: allocation.amount,
      })),
    }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Namba hii ya muamala imesharekodiwa kwa mkataba huu." }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "Salio la mkataba limebadilika. Pakia upya kisha ujaribu tena." }, { status: 409 });
    }
    console.error("Failed to record payment:", error);
    return NextResponse.json({ error: "Imeshindikana kuhifadhi malipo." }, { status: 500 });
  }
}
