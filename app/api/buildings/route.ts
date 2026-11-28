import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUserId } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

const buildingSchema = z.object({
  name: z.string().trim().min(1).max(120),
  location: z.string().trim().min(1).max(200),
  roomCount: z.number().int().min(1).max(200),
  rent: z.number().int().positive(),
});

export async function GET() {
  const ownerId = await getAuthenticatedUserId();
  if (!ownerId) {
    return NextResponse.json({ error: "Ingia kwanza ili kuona majengo." }, { status: 401 });
  }

  const buildings = await prisma.building.findMany({
    where: { ownerId },
    include: { rooms: { orderBy: { number: "asc" } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ buildings });
}

export async function POST(request: Request) {
  const ownerId = await getAuthenticatedUserId();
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
        data: { ...buildingData, ownerId },
      });
      await transaction.room.createMany({
        data: Array.from({ length: roomCount }, (_, index) => ({
          buildingId: created.id,
          number: `A-${String(index + 1).padStart(2, "0")}`,
          rent: buildingData.rent,
        })),
      });
      return transaction.building.findUniqueOrThrow({
        where: { id: created.id },
        include: { rooms: { orderBy: { number: "asc" } } },
      });
    });

    return NextResponse.json({ building }, { status: 201 });
  } catch (error) {
    console.error("Failed to create building:", error);
    return NextResponse.json({ error: "Imeshindikana kuhifadhi jengo." }, { status: 500 });
  }
}
