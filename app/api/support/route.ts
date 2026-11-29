import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/api-auth";
import { sendAppEmail } from "@/lib/email";
import { prisma } from "@/lib/prisma";

const supportMessageSchema = z.object({
  subject: z.string().trim().min(3).max(120),
  message: z.string().trim().min(10).max(5000),
});

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Ingia kwanza." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Taarifa zilizotumwa si sahihi." }, { status: 400 });
  }

  const parsed = supportMessageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Weka mada na ujumbe wenye maelezo ya kutosha." }, { status: 400 });
  }

  const supportEmail = process.env.SUPPORT_EMAIL;
  if (!supportEmail) {
    return NextResponse.json({ error: "Msaada wa email haujapangwa kwa sasa. Tafadhali jaribu tena baadaye." }, { status: 503 });
  }

  const sender = await prisma.user.findUnique({
    where: { id: user.id },
    select: { name: true, email: true },
  });
  if (!sender) return NextResponse.json({ error: "Akaunti haijapatikana." }, { status: 404 });

  const subject = parsed.data.subject.replace(/[\r\n]+/g, " ");
  const message = parsed.data.message;
  const senderName = sender.name || "Mtumiaji wa MpangajiLink";
  try {
    await sendAppEmail(
      supportEmail,
      `[MpangajiLink Support] ${subject}`,
      `Kutoka: ${senderName} (${sender.email})\nRole: ${user.role}\n\n${message}`,
      `<p><strong>Kutoka:</strong> ${escapeHtml(senderName)} (${escapeHtml(sender.email)})</p><p><strong>Role:</strong> ${escapeHtml(user.role)}</p><p>${escapeHtml(message).replace(/\n/g, "<br>")}</p>`,
    );
  } catch (error) {
    console.error("Failed to send support request:", error);
    return NextResponse.json({ error: "Imeshindikana kutuma ujumbe kwa sasa. Jaribu tena baadaye." }, { status: 503 });
  }

  return NextResponse.json({ message: "Ujumbe umetumwa kwa timu ya msaada." }, { status: 201 });
}
