import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import { TenantHome } from "@/components/tenant-home";
import { authOptions } from "@/lib/auth";

export default async function TenantPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user.id || session.user.role !== UserRole.TENANT) redirect("/");
  return <TenantHome name={session.user.name || "Mpangaji"} />;
}
