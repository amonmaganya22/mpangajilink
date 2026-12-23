import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import { TenantDashboard } from "@/components/tenant-portal";
import { authOptions } from "@/lib/auth";

export default async function TenantPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user.id || !session.user.role) redirect("/login");
  if (session.user.role !== UserRole.TENANT) {
    redirect(session.user.role === UserRole.ADMIN ? "/admin" : "/dashboard");
  }
  return <TenantDashboard />;
}
