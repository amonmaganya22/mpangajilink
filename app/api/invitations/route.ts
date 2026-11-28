import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { RoomStatus, UserRole } from "@prisma/client";
import { z } from "zod";
import { getAuthenticatedUserId } from "@/lib/api-auth";
import { sendAppEmail } from "@/lib/email";
import { prisma } from "@/lib/prisma";

const invitationSchema = z.object({
  roomId: z.string().min(1),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  monthlyRent: z.number().int().positive(),
});

export async function POST(request: Request) {
  const ownerId = await getAuthenticatedUserId(UserRole.LANDLORD);
  if (!ownerId) return NextResponse.json({ error: "Wamiliki wa nyumba walioingia pekee." }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Taarifa zilizotumwa si sahihi." }, { status: 400 });
  }
  const parsed = invitationSchema.safeParse(body);
  if (!parsed.success || parsed.data.endDate <= parsed.data.startDate) {
    return NextResponse.json({ error: "Taarifa za mwaliko au tarehe za mkataba si sahihi." }, { status: 400 });
  }

  const room = await prisma.room.findFirst({
    where: { id: parsed.data.roomId, building: { ownerId } },
    include: { building: { select: { name: true } } },
  });
  if (!room) return NextResponse.json({ error: "Chumba hakipo kwenye akaunti yako." }, { status: 404 });
  if (room.status !== RoomStatus.VACANT) {
    return NextResponse.json({ error: "Mialiko inapatikana kwa vyumba vilivyo wazi pekee." }, { status: 409 });
  }

  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const invitation = await prisma.tenantInvitation.create({
    data: {
      ownerId,
      roomId: room.id,
      email: parsed.data.email,
      tokenHash,
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
      monthlyRent: parsed.data.monthlyRent,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
    select: { id: true },
  });

  const inviteUrl = new URL(`/invite/${rawToken}`, process.env.NEXTAUTH_URL || request.url).toString();
  let emailSent = false;
  try {
    await sendAppEmail(
      parsed.data.email,
      "Mwaliko wa upangaji wa MpangajiLink",
      `Mwenye nyumba amekualika kukamilisha usajili wa chumba ${room.number} katika ${room.building.name}. Fungua kiungo hiki ndani ya siku 7: ${inviteUrl}`,
      `<p>Mwenye nyumba amekualika kukamilisha usajili wa chumba <strong>${room.number}</strong> katika <strong>${room.building.name}</strong>.</p><p><a href="${inviteUrl}">Kamilisha usajili wa mpangaji</a> (kiungo kitaisha baada ya siku 7).</p>`,
    );
    emailSent = true;
  } catch (error) {
    console.error("Failed to send tenant invitation email:", error);
    await prisma.tenantInvitation.delete({ where: { id: invitation.id } });
    return NextResponse.json(
      { error: "Imeshindikana kutuma mwaliko. Kagua mipangilio ya SMTP kisha ujaribu tena." },
      { status: 503 },
    );
  }

  return NextResponse.json({ inviteUrl, emailSent, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) }, { status: 201 });
}
