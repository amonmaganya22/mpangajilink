import { getServerSession } from "next-auth";
import { UserRole } from "@prisma/client";
import { authOptions } from "@/lib/auth";

export async function getAuthenticatedUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) return null;
  return { id: session.user.id, role: session.user.role };
}

export async function getAuthenticatedUserId(requiredRole?: UserRole) {
  const user = await getAuthenticatedUser();
  if (!user || (requiredRole && user.role !== requiredRole)) return null;
  return user.id;
}
