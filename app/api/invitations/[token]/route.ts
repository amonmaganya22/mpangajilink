import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const invitation = await prisma.tenantInvitation.findUnique({
    where: { tokenHash },
    include: {
      owner: { select: { name: true } },
      room: {
        include: { building: { select: { name: true, location: true } } },
      },
    },
  });

  if (!invitation || invitation.acceptedAt || invitation.expiresAt <= new Date()) {
    return NextResponse.json({ error: "Mwaliko huu si halali au muda wake umeisha." }, { status: 404 });
  }

  return NextResponse.json({
    invitation: {
      email: invitation.email,
      landlordName: invitation.owner.name,
      buildingName: invitation.room.building.name,
      location: invitation.room.building.location,
      roomNumber: invitation.room.number,
      monthlyRent: invitation.monthlyRent,
      startDate: invitation.startDate.toISOString().slice(0, 10),
      endDate: invitation.endDate.toISOString().slice(0, 10),
      expiresAt: invitation.expiresAt.toISOString(),
    },
  });
}
