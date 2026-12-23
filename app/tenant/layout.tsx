import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import { TenantPortal } from "@/components/tenant-portal";
import { authOptions } from "@/lib/auth";

export default async function TenantLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await getServerSession(authOptions);
  if (!session?.user.id || session.user.role !== UserRole.TENANT) redirect("/login");
  return <TenantPortal name={session.user.name || ""}>{children}</TenantPortal>;
}
