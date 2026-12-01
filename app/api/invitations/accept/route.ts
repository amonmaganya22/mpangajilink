import { createHash } from "node:crypto";
import { hash } from "bcryptjs";
import { LeaseStatus, RoomStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/api-auth";
import { encryptSensitiveValue } from "@/lib/encryption";
import { prisma } from "@/lib/prisma";

const acceptSchema = z.object({
  token: z.string().min(20).max(200),
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(30),
  identityNumber: z.string().trim().min(1).max(100),
  guarantorName: z.string().trim().min(2).max(120),
  guarantorPhone: z.string().trim().min(7).max(30),
  emergencyContactName: z.string().trim().min(2).max(120),
  emergencyContactPhone: z.string().trim().min(7).max(30),
  password: z.string().min(12).max(128).optional(),
});

class InvitationError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Taarifa zilizotumwa si sahihi." }, { status: 400 });
  }
  const parsed = acceptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Jaza taarifa zote sahihi; nenosiri liwe na herufi 12 au zaidi." }, { status: 400 });
  }

  let identityNumberEncrypted: string;
  try {
    identityNumberEncrypted = encryptSensitiveValue(parsed.data.identityNumber);
  } catch (error) {
    console.error("Identity-number encryption is not configured:", error);
    return NextResponse.json({ error: "Usimbaji fiche wa kitambulisho haujawekwa." }, { status: 503 });
  }

  const existingSession = await getAuthenticatedUser();
  if (existingSession && existingSession.role !== UserRole.TENANT) {
    return NextResponse.json({ error: "Ingia kwa akaunti ya mpangaji ili kukubali mwaliko." }, { status: 403 });
  }

  const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
  try {
    const tenant = await prisma.$transaction(async (transaction) => {
      const invitation = await transaction.tenantInvitation.findUnique({
        where: { tokenHash },
        include: { room: { select: { id: true, status: true } } },
      });
      if (!invitation || invitation.acceptedAt || invitation.expiresAt <= new Date()) {
        throw new InvitationError(404, "Mwaliko huu si halali au muda wake umeisha.");
      }

      const roomClaim = await transaction.room.updateMany({
        where: { id: invitation.roomId, status: RoomStatus.VACANT },
        data: { status: RoomStatus.OCCUPIED, rent: invitation.monthlyRent },
      });
      if (roomClaim.count !== 1) {
        throw new InvitationError(409, "Chumba hiki kimechukuliwa tayari.");
      }

      const invitationClaim = await transaction.tenantInvitation.updateMany({
        where: { id: invitation.id, acceptedAt: null, expiresAt: { gt: new Date() } },
        data: { acceptedAt: new Date() },
      });
      if (invitationClaim.count !== 1) {
        throw new InvitationError(409, "Mwaliko huu tayari umetumika.");
      }

      let tenantUserId: string;
      if (existingSession) {
        const account = await transaction.user.findUnique({
          where: { id: existingSession.id },
          select: { id: true, email: true, role: true, tenantProfile: { select: { id: true } } },
        });
        if (
          !account ||
          account.role !== UserRole.TENANT ||
          account.email !== invitation.email ||
          account.tenantProfile
        ) {
          throw new InvitationError(403, "Tumia akaunti ya mpangaji yenye barua pepe iliyoalikwa.");
        }
        tenantUserId = account.id;
      } else {
        if (!parsed.data.password) {
          throw new InvitationError(401, "Jisajili au ingia kwa akaunti ya mpangaji ili kukubali mwaliko.");
        }
        const existingAccount = await transaction.user.findUnique({
          where: { email: invitation.email },
          select: { id: true },
        });
        if (existingAccount) {
          throw new InvitationError(409, "Barua pepe hii tayari ina akaunti. Ingia kwanza, kisha ufungue tena kiungo cha mwaliko.");
        }
        const account = await transaction.user.create({
          data: {
            name: parsed.data.name,
            email: invitation.email,
            passwordHash: await hash(parsed.data.password, 12),
            role: UserRole.TENANT,
          },
          select: { id: true },
        });
        tenantUserId = account.id;
      }

      return transaction.tenant.create({
        data: {
          ownerId: invitation.ownerId,
          userId: tenantUserId,
          name: parsed.data.name,
          email: invitation.email,
          phone: parsed.data.phone,
          identityNumberEncrypted,
          guarantorName: parsed.data.guarantorName,
          guarantorPhone: parsed.data.guarantorPhone,
          emergencyContactName: parsed.data.emergencyContactName,
          emergencyContactPhone: parsed.data.emergencyContactPhone,
          leases: {
            create: {
              roomId: invitation.roomId,
              startDate: invitation.startDate,
              endDate: invitation.endDate,
              monthlyRent: invitation.monthlyRent,
              status: LeaseStatus.ACTIVE,
            },
          },
        },
        select: { id: true, name: true, email: true },
      });
    });

    return NextResponse.json({ tenant }, { status: 201 });
  } catch (error) {
    if (error instanceof InvitationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Failed to accept tenant invitation:", error);
    return NextResponse.json({ error: "Imeshindikana kukamilisha usajili." }, { status: 500 });
  }
}
