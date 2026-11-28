import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendAppEmail } from "@/lib/email";

const requestSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
});

const genericResponse = {
  message: "Ikiwa akaunti inatumia barua pepe hiyo, kiungo cha kubadili nenosiri kitatumwa.",
};

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Taarifa zilizotumwa si sahihi." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Weka barua pepe sahihi." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true, email: true, name: true },
  });
  if (!user) return NextResponse.json(genericResponse);

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    }),
  ]);

  const resetUrl = new URL("/reset-password", request.url);
  resetUrl.searchParams.set("token", token);
  const safeUrl = resetUrl.toString();
  try {
    await sendAppEmail(
      user.email,
      "Badili nenosiri la MpangajiLink",
      `Habari ${user.name}, tumepokea ombi la kubadili nenosiri lako. Fungua kiungo hiki ndani ya saa moja: ${safeUrl}\nIkiwa hukuomba mabadiliko haya, puuza ujumbe huu.`,
      `<p>Habari ${user.name},</p><p>Tumepokea ombi la kubadili nenosiri lako.</p><p><a href="${safeUrl}">Weka nenosiri jipya</a> (kiungo kitaisha baada ya saa moja).</p><p>Ikiwa hukuomba mabadiliko haya, puuza ujumbe huu.</p>`,
    );
  } catch (error) {
    console.error("Failed to send password-reset email:", error);
  }

  return NextResponse.json(genericResponse);
}
