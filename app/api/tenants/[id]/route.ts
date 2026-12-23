import { NextResponse } from "next/server";
import { LeaseStatus, UserRole } from "@prisma/client";
import { getAuthenticatedUserId } from "@/lib/api-auth";
import { decryptSensitiveValue } from "@/lib/encryption";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const ownerId = await getAuthenticatedUserId(UserRole.LANDLORD);
  if (!ownerId) {
    return NextResponse.json({ error: "Ingia kwanza ili kuona taarifa za mpangaji." }, { status: 401 });
  }

  const { id } = await params;
  const tenant = await prisma.tenant.findFirst({
    where: { id, ownerId },
    include: {
      leases: {
        where: { status: LeaseStatus.ACTIVE },
        include: {
          room: {
            include: { building: { select: { id: true, name: true, location: true } } },
          },
        },
      },
    },
  });
  if (!tenant) {
    return NextResponse.json({ error: "Mpangaji hajapatikana." }, { status: 404 });
  }

  try {
    const { identityNumberEncrypted, ...tenantDetails } = tenant;
    return NextResponse.json({
      tenant: {
        ...tenantDetails,
        identityNumber: identityNumberEncrypted
          ? decryptSensitiveValue(identityNumberEncrypted)
          : null,
      },
    });
  } catch (error) {
    console.error("Failed to decrypt tenant identity number:", error);
    return NextResponse.json(
      { error: "Imeshindikana kusoma taarifa ya kitambulisho." },
      { status: 500 },
    );
  }
}
