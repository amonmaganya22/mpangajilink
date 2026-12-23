import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import { getAuthenticatedUserId } from "@/lib/api-auth";
import { apiErrorResponse } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

const buildingUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  location: z.string().trim().min(1).max(200),
  roomCount: z.number().int().min(1).max(200),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  let ownerId: string | null;
  try {
    ownerId = await getAuthenticatedUserId(UserRole.LANDLORD);
  } catch (error) {
    return apiErrorResponse(error, "PATCH /api/buildings authentication failed");
  }
  if (!ownerId) {
    return NextResponse.json({ error: "Ingia kwanza ili kuhariri jengo." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Taarifa zilizotumwa si sahihi." }, { status: 400 });
  }

  const parsed = buildingUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Taarifa za jengo hazijakidhi masharti." }, { status: 400 });
  }

  const { id } = await params;
  const { name, location, roomCount } = parsed.data;
  try {
    const result = await prisma.$transaction(async (transaction) => {
      const building = await transaction.building.findFirst({
        where: { id, ownerId },
        include: {
          rooms: {
            orderBy: { number: "desc" },
            include: { _count: { select: { leases: true, invitations: true } } },
          },
        },
      });
      if (!building) return { kind: "not-found" as const };

      const roomDifference = roomCount - building.rooms.length;
      if (roomDifference < 0) {
        const removableRooms = building.rooms.filter((room) =>
          room.status === "VACANT" && room._count.leases === 0 && room._count.invitations === 0
        );
        if (removableRooms.length < Math.abs(roomDifference)) {
          return { kind: "rooms-in-use" as const };
        }
        await transaction.room.deleteMany({
          where: { id: { in: removableRooms.slice(0, Math.abs(roomDifference)).map((room) => room.id) } },
        });
      } else if (roomDifference > 0) {
        const roomNumbers = new Set(building.rooms.map((room) => room.number));
        const newRooms: { buildingId: string; number: string; rent: number }[] = [];
        let nextRoomNumber = 1;
        while (newRooms.length < roomDifference) {
          const number = `A-${String(nextRoomNumber).padStart(2, "0")}`;
          if (!roomNumbers.has(number)) {
            roomNumbers.add(number);
            newRooms.push({ buildingId: building.id, number, rent: 0 });
          }
          nextRoomNumber += 1;
        }
        await transaction.room.createMany({ data: newRooms });
      }

      await transaction.building.update({
        where: { id: building.id },
        data: { name, location },
      });
      return { kind: "updated" as const };
    });

    if (result.kind === "not-found") {
      return NextResponse.json({ error: "Jengo halijapatikana kwenye akaunti yako." }, { status: 404 });
    }
    if (result.kind === "rooms-in-use") {
      return NextResponse.json({ error: "Vyumba vinavyotumika au vyenye mikataba haviwezi kuondolewa." }, { status: 409 });
    }
    return NextResponse.json({ updated: true });
  } catch (error) {
    return apiErrorResponse(error, "PATCH /api/buildings failed");
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  let ownerId: string | null;
  try {
    ownerId = await getAuthenticatedUserId(UserRole.LANDLORD);
  } catch (error) {
    return apiErrorResponse(error, "DELETE /api/buildings authentication failed");
  }
  if (!ownerId) {
    return NextResponse.json({ error: "Ingia kwanza ili kufuta jengo." }, { status: 401 });
  }

  const { id } = await params;
  try {
    const result = await prisma.$transaction(async (transaction) => {
      const building = await transaction.building.findFirst({
        where: { id, ownerId },
        select: { id: true },
      });
      if (!building) return false;

      const leases = await transaction.lease.findMany({
        where: { room: { buildingId: building.id } },
        select: { id: true },
      });
      const leaseIds = leases.map((lease) => lease.id);

      if (leaseIds.length > 0) {
        await transaction.payment.deleteMany({ where: { leaseId: { in: leaseIds } } });
        await transaction.paymentReceipt.deleteMany({ where: { leaseId: { in: leaseIds } } });
        await transaction.lease.deleteMany({ where: { id: { in: leaseIds } } });
      }

      await transaction.building.delete({ where: { id: building.id } });
      return true;
    });

    if (!result) {
      return NextResponse.json({ error: "Jengo halijapatikana kwenye akaunti yako." }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return apiErrorResponse(error, "DELETE /api/buildings failed");
  }
}
