import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import { AdminPortal } from "@/components/admin-portal";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function AdminPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user.id || !session.user.role) redirect("/login");
  if (session.user.role !== UserRole.ADMIN) {
    redirect(session.user.role === UserRole.TENANT ? "/tenant" : "/dashboard");
  }

  const [users, landlords, tenants, buildings, rooms, leases, payments, receipts, legacyPayments] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: UserRole.LANDLORD } }),
    prisma.tenant.count(),
    prisma.building.count(),
    prisma.room.count(),
    prisma.lease.count({ where: { status: "ACTIVE" } }),
    prisma.payment.aggregate({ _sum: { amount: true }, _count: { id: true } }),
    prisma.paymentReceipt.count(),
    prisma.payment.count({ where: { receiptId: null } }),
  ]);

  return <AdminPortal
    name={session.user.name || ""}
    stats={{
      users,
      landlords,
      tenants,
      buildings,
      rooms,
      leases,
      paymentCount: receipts + legacyPayments,
      paymentAmount: payments._sum.amount ?? 0,
    }}
  />;
}
