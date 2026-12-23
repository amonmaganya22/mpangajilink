const { hash } = require("bcryptjs");
const { PrismaClient, UserRole } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const name = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!name || name.length < 2 || name.length > 100) {
    throw new Error("Set ADMIN_NAME to a name between 2 and 100 characters.");
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error("Set ADMIN_EMAIL to a valid email address.");
  }
  if (!password || password.length < 12 || password.length > 128) {
    throw new Error("Set ADMIN_PASSWORD to a password between 12 and 128 characters.");
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { role: true },
  });
  if (existing) {
    if (existing.role !== UserRole.ADMIN) {
      throw new Error("That email already belongs to a non-admin account; no changes were made.");
    }
    console.log("An admin account with that email already exists; no changes were made.");
    return;
  }

  await prisma.user.create({
    data: {
      name,
      email,
      passwordHash: await hash(password, 12),
      role: UserRole.ADMIN,
      isActive: true,
    },
    select: { id: true },
  });
  console.log("Admin account created.");
}

main()
  .catch((error) => {
    console.error("Admin seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
