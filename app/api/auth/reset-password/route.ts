import { createHash } from "node:crypto";
import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const resetSchema = z.object({
  token: z.string().min(20).max(200),
  password: z.string().min(12).max(128),
});

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (!token) return NextResponse.json({ valid: false });

  const reset = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { usedAt: true, expiresAt: true },
  });
  return NextResponse.json({
    valid: Boolean(reset && !reset.usedAt && reset.expiresAt > new Date()),
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Taarifa zilizotumwa si sahihi." }, { status: 400 });
  }

  const parsed = resetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Kiungo au nenosiri si sahihi. Nenosiri liwe na angalau herufi 12." },
      { status: 400 },
    );
  }

  const tokenHash = hashToken(parsed.data.token);
  const newPasswordHash = await hash(parsed.data.password, 12);
  const result = await prisma.$transaction(async (transaction) => {
    const reset = await transaction.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, usedAt: true, expiresAt: true },
    });
    if (!reset || reset.usedAt || reset.expiresAt <= new Date()) return false;

    const consumed = await transaction.passwordResetToken.updateMany({
      where: { id: reset.id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (consumed.count !== 1) return false;

    await transaction.user.update({
      where: { id: reset.userId },
      data: {
        passwordHash: newPasswordHash,
        sessionVersion: { increment: 1 },
      },
    });
    return true;
  });

  if (!result) {
    return NextResponse.json({ error: "Kiungo hiki kimeisha muda au tayari kimetumika." }, { status: 400 });
  }
  return NextResponse.json({ message: "Nenosiri limebadilishwa. Sasa unaweza kuingia." });
}
