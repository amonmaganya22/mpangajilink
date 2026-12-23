import { NextResponse } from "next/server";
import { LeaseStatus, RoomStatus, UserRole } from "@prisma/client";
import { z } from "zod";
import { getAuthenticatedUserId } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

const roomStatusSchema = z.object({
  status: z.nativeEnum(RoomStatus),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const ownerId = await getAuthenticatedUserId(UserRole.LANDLORD);
  if (!ownerId) {
    return NextResponse.json({ error: "Ingia kwanza ili kubadili hali ya chumba." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Taarifa zilizotumwa si sahihi." }, { status: 400 });
  }

  const parsed = roomStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Hali ya chumba si sahihi." }, { status: 400 });
  }

  const { id } = await params;
  const room = await prisma.room.findFirst({
    where: { id, building: { ownerId } },
    select: { id: true },
  });
  if (!room) {
    return NextResponse.json({ error: "Chumba hakijapatikana." }, { status: 404 });
  }

  if (parsed.data.status !== RoomStatus.OCCUPIED) {
    const activeLease = await prisma.lease.findFirst({
      where: { roomId: id, status: LeaseStatus.ACTIVE },
      select: { id: true },
    });
    if (activeLease) {
      return NextResponse.json(
        { error: "Maliza mkataba wa mpangaji kabla ya kufungua au kuweka matengenezo ya chumba." },
        { status: 409 },
      );
    }
  }

  const updated = await prisma.room.updateMany({
    where: { id, building: { ownerId } },
    data: { status: parsed.data.status },
  });
  if (updated.count !== 1) {
    return NextResponse.json({ error: "Chumba hakijapatikana." }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
