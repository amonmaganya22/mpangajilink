import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { getAuthenticatedUserId } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const adminId = await getAuthenticatedUserId(UserRole.ADMIN);
  if (!adminId) return NextResponse.json({ error: "Huna ruhusa ya kuona takwimu hizi." }, { status: 403 });

  const [users, landlords, tenants, buildings, rooms, activeLeases, payments] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: UserRole.LANDLORD } }),
    prisma.tenant.count(),
    prisma.building.count(),
    prisma.room.count(),
    prisma.lease.count({ where: { status: "ACTIVE" } }),
    prisma.payment.aggregate({ _sum: { amount: true }, _count: { id: true } }),
  ]);
  return NextResponse.json({
    stats: {
      users,
      landlords,
      tenants,
      buildings,
      rooms,
      activeLeases,
      payments: payments._count.id,
      collectedAmount: payments._sum.amount ?? 0,
    },
  });
}
