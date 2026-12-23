import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import { ProfileForm } from "@/components/profile-form";
import { authOptions } from "@/lib/auth";

export default async function ProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user.id || !session.user.role) redirect("/login");
  const returnTo = session.user.role === UserRole.ADMIN
    ? "/admin"
    : session.user.role === UserRole.TENANT
      ? "/tenant"
      : "/dashboard";
  return <ProfileForm returnTo={returnTo} />;
}
