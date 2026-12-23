import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { sendAppEmail } from "@/lib/email";

type ResetUser = { id: string; email: string; name: string };

export async function sendPasswordResetLink(user: ResetUser, requestUrl: string) {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const reset = await prisma.$transaction(async (transaction) => {
    await transaction.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } });
    return transaction.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
      select: { id: true },
    });
  });

  const resetUrl = new URL("/reset-password", requestUrl);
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
    try {
      await prisma.passwordResetToken.delete({ where: { id: reset.id } });
    } catch (cleanupError) {
      console.error("Failed to remove unsent password-reset token:", cleanupError);
    }
    throw error;
  }
}
