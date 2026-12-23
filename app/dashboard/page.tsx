import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import Dashboard from "@/components/dashboard";
import { authOptions } from "@/lib/auth";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user.id || !session.user.role) redirect("/login");
  if (session.user.role !== UserRole.LANDLORD) {
    redirect(session.user.role === UserRole.ADMIN ? "/admin" : "/tenant");
  }
  return <Dashboard ownerEmail={session.user.email || ""} ownerName={session.user.name || "Mwenye nyumba"} />;
}
