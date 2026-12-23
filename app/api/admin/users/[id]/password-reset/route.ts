import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { getAuthenticatedUserId } from "@/lib/api-auth";
import { sendPasswordResetLink } from "@/lib/password-reset";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const adminId = await getAuthenticatedUserId(UserRole.ADMIN);
  if (!adminId) return NextResponse.json({ error: "Huna ruhusa ya kuanzisha mabadiliko ya nenosiri." }, { status: 403 });

  const { id } = await params;
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true, name: true, isActive: true },
  });
  if (!user) return NextResponse.json({ error: "Akaunti haijapatikana." }, { status: 404 });
  if (!user.isActive) return NextResponse.json({ error: "Washa akaunti kabla ya kuanzisha mabadiliko ya nenosiri." }, { status: 409 });

  try {
    await prisma.adminAuditLog.create({
      data: {
        actorId: adminId,
        targetId: id,
        action: "PASSWORD_RESET_REQUESTED",
        changes: "[]",
      },
    });
    await sendPasswordResetLink(user, request.url);
    return NextResponse.json({ message: "Kiungo cha kubadili nenosiri kimetumwa kwa barua pepe ya akaunti." });
  } catch (error) {
    console.error("Failed to initiate an admin password reset:", error);
    return NextResponse.json({ error: "Imeshindikana kutuma kiungo cha kubadili nenosiri." }, { status: 503 });
  }
}
