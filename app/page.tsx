import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import { authOptions } from "@/lib/auth";

export default async function HomePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user.id || !session.user.role) redirect("/login");
  if (session.user.role === UserRole.ADMIN) redirect("/admin");
  if (session.user.role === UserRole.TENANT) redirect("/tenant");
  redirect("/dashboard");
}
