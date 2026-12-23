import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetLink } from "@/lib/password-reset";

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
    select: { id: true, email: true, name: true, isActive: true },
  });
  if (!user || !user.isActive) return NextResponse.json(genericResponse);

  try {
    await sendPasswordResetLink(user, request.url);
  } catch (error) {
    console.error("Failed to send password-reset email:", error);
  }

  return NextResponse.json(genericResponse);
}
