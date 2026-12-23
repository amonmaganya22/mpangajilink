import { NextResponse } from "next/server";
import { LeaseStatus, RoomStatus, UserRole } from "@prisma/client";
import { z } from "zod";
import { getAuthenticatedUserId } from "@/lib/api-auth";
import { apiErrorResponse } from "@/lib/api-error";
import { encryptSensitiveValue } from "@/lib/encryption";
import { prisma } from "@/lib/prisma";

const tenantSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(30),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  identityNumber: z.string().trim().min(1).max(100),
  guarantorName: z.string().trim().min(2).max(120),
  guarantorPhone: z.string().trim().min(7).max(30),
  emergencyContactName: z.string().trim().min(2).max(120),
  emergencyContactPhone: z.string().trim().min(7).max(30),
  roomId: z.string().min(1),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  monthlyRent: z.number().int().positive(),
});

export async function GET() {
  let ownerId: string | null;
  try {
    ownerId = await getAuthenticatedUserId(UserRole.LANDLORD);
  } catch (error) {
    return apiErrorResponse(error, "GET /api/tenants authentication failed");
  }
  if (!ownerId) {
    return NextResponse.json({ error: "Ingia kwanza ili kuona wapangaji." }, { status: 401 });
  }

  try {
    const tenants = await prisma.tenant.findMany({
      where: { ownerId },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        guarantorName: true,
        guarantorPhone: true,
        emergencyContactName: true,
        emergencyContactPhone: true,
        leases: {
          include: { room: { include: { building: { select: { id: true, name: true } } } } },
          orderBy: { startDate: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ tenants });
  } catch (error) {
    return apiErrorResponse(error, "GET /api/tenants failed");
  }
}

export async function POST(request: Request) {
  let ownerId: string | null;
  try {
    ownerId = await getAuthenticatedUserId(UserRole.LANDLORD);
  } catch (error) {
    return apiErrorResponse(error, "POST /api/tenants authentication failed");
  }
  if (!ownerId) {
    return NextResponse.json({ error: "Ingia kwanza ili kuongeza mpangaji." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Taarifa zilizotumwa si sahihi." }, { status: 400 });
  }

  const parsed = tenantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Taarifa za mpangaji hazijakidhi masharti." }, { status: 400 });
  }

  const data = parsed.data;
  if (data.endDate <= data.startDate) {
    return NextResponse.json({ error: "Tarehe ya mwisho lazima iwe baada ya tarehe ya kuanza." }, { status: 400 });
  }

  let identityNumberEncrypted: string;
  try {
    identityNumberEncrypted = encryptSensitiveValue(data.identityNumber);
  } catch (error) {
    console.error("Identity-number encryption is not configured:", error);
    return NextResponse.json({ error: "Usimbaji fiche wa kitambulisho haujawekwa." }, { status: 503 });
  }

  try {
    const tenant = await prisma.$transaction(async (transaction) => {
      const room = await transaction.room.findFirst({
        where: { id: data.roomId, building: { ownerId } },
        select: { id: true, status: true },
      });
      if (!room) {
        return { error: "Chumba hakipo kwenye akaunti yako." as const, status: 404 };
      }
      if (room.status !== RoomStatus.VACANT) {
        return { error: "Chumba hakipo wazi kwa sasa." as const, status: 409 };
      }

      const roomUpdate = await transaction.room.updateMany({
        where: { id: room.id, status: RoomStatus.VACANT },
        data: { status: RoomStatus.OCCUPIED, rent: data.monthlyRent },
      });
      if (roomUpdate.count !== 1) {
        return { error: "Chumba hakipo wazi kwa sasa." as const, status: 409 };
      }

      const createdTenant = await transaction.tenant.create({
        data: {
          ownerId,
          name: data.name,
          phone: data.phone,
          email: data.email || null,
          identityNumberEncrypted,
          guarantorName: data.guarantorName,
          guarantorPhone: data.guarantorPhone,
          emergencyContactName: data.emergencyContactName,
          emergencyContactPhone: data.emergencyContactPhone,
          leases: {
            create: {
              roomId: room.id,
              startDate: data.startDate,
              endDate: data.endDate,
              monthlyRent: data.monthlyRent,
            },
          },
        },
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          guarantorName: true,
          guarantorPhone: true,
          emergencyContactName: true,
          emergencyContactPhone: true,
          leases: {
            include: {
              room: {
                include: { building: { select: { id: true, name: true } } },
              },
            },
          },
        },
      });

      return { tenant: createdTenant };
    });

    if ("error" in tenant) {
      return NextResponse.json({ error: tenant.error }, { status: tenant.status });
    }
    return NextResponse.json({ tenant: tenant.tenant }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "POST /api/tenants failed");
  }
}
