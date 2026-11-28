import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import { LogoutButton } from "@/components/logout-button";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function AdminPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user.id || session.user.role !== UserRole.ADMIN) redirect("/dashboard");

  const [users, landlords, tenants, buildings, rooms, leases, payments] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: UserRole.LANDLORD } }),
    prisma.tenant.count(),
    prisma.building.count(),
    prisma.room.count(),
    prisma.lease.count({ where: { status: "ACTIVE" } }),
    prisma.payment.aggregate({ _sum: { amount: true }, _count: { id: true } }),
  ]);

  const stats = [
    ["Watumiaji wote", users.toLocaleString("sw-TZ")],
    ["Wamiliki wa nyumba", landlords.toLocaleString("sw-TZ")],
    ["Wapangaji", tenants.toLocaleString("sw-TZ")],
    ["Majengo", buildings.toLocaleString("sw-TZ")],
    ["Vyumba", rooms.toLocaleString("sw-TZ")],
    ["Mikataba hai", leases.toLocaleString("sw-TZ")],
    ["Malipo yaliyorekodiwa", payments._count.id.toLocaleString("sw-TZ")],
    ["Jumla ya malipo", `TZS ${new Intl.NumberFormat("sw-TZ").format(payments._sum.amount ?? 0)}`],
  ];

  return (
    <main className="admin-page">
      <header className="admin-header">
        <div><p className="eyebrow">MPANGAJILINK · ADMIN</p><h1>Dashibodi ya mfumo</h1><p>Takwimu za jumla za mfumo.</p></div>
        <LogoutButton />
      </header>
      <section aria-label="Takwimu za mfumo" className="admin-stats">
        {stats.map(([label, value]) => <article className="admin-stat" key={label}><span>{label}</span><strong>{value}</strong></article>)}
      </section>
    </main>
  );
}
