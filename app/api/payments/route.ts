import { NextResponse } from "next/server";
import { LeaseStatus, PaymentMethod } from "@prisma/client";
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
  const requestedStartPeriod = billingPeriod && billingYear && billingMonth
    ? new Date(Date.UTC(billingYear, billingMonth - 1, 1))
    : null;

  try {
    const result = await prisma.$transaction(async (transaction) => {
      const lease = await transaction.lease.findFirst({
        where: {
          id: leaseId,
          status: LeaseStatus.ACTIVE,
          tenant: { ownerId },
        },
        include: { payments: { select: { period: true, amount: true } } },
      });
      if (!lease) {
        return { error: "Mkataba haupatikani kwenye akaunti yako.", status: 404 as const };
      }

      const leaseStartPeriod = new Date(Date.UTC(lease.startDate.getUTCFullYear(), lease.startDate.getUTCMonth(), 1));
      const leaseEndPeriod = new Date(Date.UTC(lease.endDate.getUTCFullYear(), lease.endDate.getUTCMonth(), 1));
      const startPeriod = requestedStartPeriod ?? leaseStartPeriod;
      if (startPeriod < leaseStartPeriod || startPeriod > leaseEndPeriod) {
        return { error: "Mwezi wa malipo lazima uwe ndani ya muda wa mkataba.", status: 400 as const };
      }

      const submittedAmount = amountPaid ?? ((requestedMonths ?? 1) * lease.monthlyRent);
      const existingPaidTotal = lease.payments.reduce((total, payment) => total + payment.amount, 0);
      const leaseBalance = Math.max(0, lease.monthlyRent * monthsInLease(lease.startDate, lease.endDate) - existingPaidTotal);
      if (submittedAmount > leaseBalance) {
        return { error: "Kiasi kinazidi salio lote la kodi ya mkataba.", status: 400 as const };
      }

      let remainingAmount = submittedAmount;
      const periodCount =
        (leaseEndPeriod.getUTCFullYear() - startPeriod.getUTCFullYear()) * 12
        + leaseEndPeriod.getUTCMonth() - startPeriod.getUTCMonth() + 1;
      const maximumPeriods = Math.min(periodCount, requestedMonths ?? periodCount);
      const scheduledPayments: { leaseId: string; period: Date; amount: number; method: PaymentMethod; reference: string | null; paidAt: Date }[] = [];

      for (let index = 0; index < maximumPeriods && remainingAmount > 0; index += 1) {
        const period = new Date(Date.UTC(startPeriod.getUTCFullYear(), startPeriod.getUTCMonth() + index, 1));
        const alreadyPaid = lease.payments
          .filter((payment) => periodForApi(payment.period) === periodForApi(period))
          .reduce((total, payment) => total + payment.amount, 0);
        const outstanding = Math.max(0, lease.monthlyRent - alreadyPaid);
        const allocatedAmount = Math.min(outstanding, remainingAmount);
        if (allocatedAmount > 0) {
          scheduledPayments.push({
            leaseId: lease.id,
            period,
            amount: allocatedAmount,
            method,
            reference: reference || null,
            paidAt,
          });
          remainingAmount -= allocatedAmount;
        }
      }

      if (remainingAmount > 0) {
        return { error: "Kiasi kinazidi salio la kodi lililobaki kuanzia mwezi uliochaguliwa.", status: 400 as const };
      }
      if (scheduledPayments.length === 0) {
        return { error: "Hakuna salio la kodi lililobaki katika kipindi kilichochaguliwa.", status: 409 as const };
      }

      await transaction.payment.createMany({ data: scheduledPayments });
      return {
        payments: scheduledPayments,
        monthsPaid: scheduledPayments.length,
        startPeriod: periodForApi(scheduledPayments[0].period),
        endPeriod: periodForApi(scheduledPayments[scheduledPayments.length - 1].period),
      };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("Failed to record payment:", error);
    return NextResponse.json({ error: "Imeshindikana kuhifadhi malipo." }, { status: 500 });
  }
}
