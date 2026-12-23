import { NextResponse } from "next/server";
import { LeaseStatus, RoomStatus, UserRole } from "@prisma/client";
import { z } from "zod";
import { getAuthenticatedUserId } from "@/lib/api-auth";
import { apiErrorResponse } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

const moveOutSchema = z.object({
  leaseId: z.string().min(1),
  moveOutDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().max(1000).optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let ownerId: string | null;
  try {
    ownerId = await getAuthenticatedUserId(UserRole.LANDLORD);
  } catch (error) {
    return apiErrorResponse(error, "POST /api/tenants/[id]/move-out authentication failed");
  }
  if (!ownerId) {
    return NextResponse.json({ error: "Ingia kwanza ili kusajili kuhama kwa mpangaji." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Taarifa zilizotumwa si sahihi." }, { status: 400 });
  }

  const parsed = moveOutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Taarifa za kuhama hazijakidhi masharti." }, { status: 400 });
  }

  const moveOutDate = new Date(`${parsed.data.moveOutDate}T00:00:00.000Z`);
  if (Number.isNaN(moveOutDate.getTime()) || moveOutDate.toISOString().slice(0, 10) !== parsed.data.moveOutDate) {
    return NextResponse.json({ error: "Tarehe ya kuhama si sahihi." }, { status: 400 });
  }

  const { id: tenantId } = await params;
  try {
    const result = await prisma.$transaction(async (transaction) => {
      const lease = await transaction.lease.findFirst({
        where: {
          id: parsed.data.leaseId,
          tenantId,
          status: LeaseStatus.ACTIVE,
          tenant: { ownerId },
        },
        select: { id: true, startDate: true, roomId: true },
      });
      if (!lease) return { kind: "not-found" as const };
      if (moveOutDate < lease.startDate) return { kind: "invalid-date" as const };
      const anotherActiveLease = await transaction.lease.findFirst({
        where: { roomId: lease.roomId, status: LeaseStatus.ACTIVE, id: { not: lease.id } },
        select: { id: true },
      });
      if (anotherActiveLease) return { kind: "room-in-use" as const };

      const updatedLease = await transaction.lease.updateMany({
        where: { id: lease.id, status: LeaseStatus.ACTIVE },
        data: {
          status: LeaseStatus.MOVED_OUT,
          endDate: moveOutDate,
          moveOutDate,
          moveOutReason: parsed.data.reason || null,
        },
      });
      if (updatedLease.count !== 1) return { kind: "not-found" as const };

      await transaction.room.update({
        where: { id: lease.roomId },
        data: { status: RoomStatus.VACANT },
      });
      return { kind: "moved-out" as const };
    });

    if (result.kind === "not-found") {
      return NextResponse.json({ error: "Mkataba unaoendelea wa mpangaji haupatikani." }, { status: 404 });
    }
    if (result.kind === "invalid-date") {
      return NextResponse.json({ error: "Tarehe ya kuhama haiwezi kuwa kabla ya tarehe ya kuanza mkataba." }, { status: 400 });
    }
    if (result.kind === "room-in-use") {
      return NextResponse.json({ error: "Chumba kina mkataba mwingine unaoendelea." }, { status: 409 });
    }
    return NextResponse.json({ movedOut: true });
  } catch (error) {
    return apiErrorResponse(error, "POST /api/tenants/[id]/move-out failed");
  }
}
