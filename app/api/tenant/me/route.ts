import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { getAuthenticatedUserId } from "@/lib/api-auth";
import { decryptSensitiveValue } from "@/lib/encryption";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const tenantUserId = await getAuthenticatedUserId(UserRole.TENANT);
  if (!tenantUserId) return NextResponse.json({ error: "Huna ruhusa ya kuona taarifa hizi." }, { status: 403 });

  const tenant = await prisma.tenant.findUnique({
    where: { userId: tenantUserId },
    include: {
      user: { select: { name: true, email: true } },
      owner: { select: { name: true, email: true } },
      leases: {
        include: {
          room: {
            include: { building: { select: { name: true, location: true } } },
          },
          payments: {
            include: { receipt: { select: { id: true, amount: true } } },
            orderBy: [{ period: "desc" }, { paidAt: "desc" }],
          },
        },
        orderBy: { startDate: "desc" },
      },
    },
  });
  if (!tenant) return NextResponse.json({ error: "Wasifu wa mpangaji haujapatikana." }, { status: 404 });

  try {
    const { identityNumberEncrypted, ...profile } = tenant;
    return NextResponse.json({
      tenant: {
        ...profile,
        accountEmail: tenant.user?.email ?? null,
        name: tenant.name || tenant.user?.name || "",
        identityNumber: identityNumberEncrypted ? decryptSensitiveValue(identityNumberEncrypted) : null,
      },
    });
  } catch (error) {
    console.error("Failed to decrypt tenant's own identity number:", error);
    return NextResponse.json({ error: "Imeshindikana kusoma taarifa ya kitambulisho." }, { status: 500 });
  }
}
