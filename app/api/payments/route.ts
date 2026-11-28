import { NextResponse } from "next/server";
import { LeaseStatus, PaymentMethod, Prisma } from "@prisma/client";
import { z } from "zod";
import { getAuthenticatedUserId } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

const paymentSchema = z.object({
  leaseId: z.string().min(1),
  method: z.nativeEnum(PaymentMethod),
  reference: z.string().trim().max(120).optional(),
  paidAt: z.coerce.date(),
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

  const { leaseId, method, reference, paidAt } = parsed.data;
  const period = new Date(Date.UTC(paidAt.getUTCFullYear(), paidAt.getUTCMonth(), 1));

  try {
    const lease = await prisma.lease.findFirst({
      where: {
        id: leaseId,
        status: LeaseStatus.ACTIVE,
        tenant: { ownerId },
      },
      select: { id: true, monthlyRent: true },
    });
    if (!lease) {
      return NextResponse.json({ error: "Mkataba haupatikani kwenye akaunti yako." }, { status: 404 });
    }

    const payment = await prisma.payment.create({
      data: {
        leaseId: lease.id,
        period,
        amount: lease.monthlyRent,
        method,
        reference: reference || null,
        paidAt,
      },
    });

    return NextResponse.json({ payment }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Malipo ya kodi ya mwezi huo tayari yamerekodiwa." }, { status: 409 });
    }

    console.error("Failed to record payment:", error);
    return NextResponse.json({ error: "Imeshindikana kuhifadhi malipo." }, { status: 500 });
  }
}
