import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import { getAuthenticatedUserId } from "@/lib/api-auth";
import { apiErrorResponse } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

const buildingSchema = z.object({
  name: z.string().trim().min(1).max(120),
  location: z.string().trim().min(1).max(200),
  roomCount: z.number().int().min(1).max(200),
});

export async function GET() {
  let ownerId: string | null;
  try {
    ownerId = await getAuthenticatedUserId(UserRole.LANDLORD);
  } catch (error) {
    return apiErrorResponse(error, "GET /api/buildings authentication failed");
  }
  if (!ownerId) {
    return NextResponse.json({ error: "Ingia kwanza ili kuona majengo." }, { status: 401 });
  }

  try {
    const buildings = await prisma.building.findMany({
      where: { ownerId },
      include: { rooms: { orderBy: { number: "asc" } } },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ buildings });
  } catch (error) {
    return apiErrorResponse(error, "GET /api/buildings failed");
  }
}

export async function POST(request: Request) {
  let ownerId: string | null;
  try {
    ownerId = await getAuthenticatedUserId(UserRole.LANDLORD);
  } catch (error) {
    return apiErrorResponse(error, "POST /api/buildings authentication failed");
  }
  if (!ownerId) {
    return NextResponse.json({ error: "Ingia kwanza ili kuongeza jengo." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Taarifa zilizotumwa si sahihi." }, { status: 400 });
  }

  const parsed = buildingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Taarifa za jengo hazijakidhi masharti." }, { status: 400 });
  }

  const { roomCount, ...buildingData } = parsed.data;
  try {
    const building = await prisma.$transaction(async (transaction) => {
      const created = await transaction.building.create({
        data: { ...buildingData, ownerId, rent: 0 },
      });
      await transaction.room.createMany({
        data: Array.from({ length: roomCount }, (_, index) => ({
          buildingId: created.id,
          number: `A-${String(index + 1).padStart(2, "0")}`,
          rent: 0,
        })),
      });
      return transaction.building.findUniqueOrThrow({
        where: { id: created.id },
        include: { rooms: { orderBy: { number: "asc" } } },
      });
    });

    return NextResponse.json({ building }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "POST /api/buildings failed");
  }
}
