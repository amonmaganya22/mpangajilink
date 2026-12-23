import { NextResponse } from "next/server";
import { Prisma, UserRole } from "@prisma/client";
import { z } from "zod";
import { getAuthenticatedUserId } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

const updateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()).optional(),
  role: z.nativeEnum(UserRole).optional(),
  isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");

const deleteSchema = z.object({
  confirmEmail: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const adminId = await getAuthenticatedUserId(UserRole.ADMIN);
  if (!adminId) return NextResponse.json({ error: "Huna ruhusa ya kusimamia watumiaji." }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Taarifa zilizotumwa si sahihi." }, { status: 400 });
  }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Jina, barua pepe, jukumu au hali ya akaunti si sahihi." }, { status: 400 });
  }

  const { id } = await params;
  try {
    const result = await prisma.$transaction(async (transaction) => {
      const current = await transaction.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
          tenantProfile: { select: { id: true } },
        },
      });
      if (!current) return { kind: "not-found" as const };

      const changes: { name?: string; email?: string; role?: UserRole; isActive?: boolean } = {};
      if (parsed.data.name !== undefined && parsed.data.name !== current.name) changes.name = parsed.data.name;
      if (parsed.data.email !== undefined && parsed.data.email !== current.email) changes.email = parsed.data.email;
      if (parsed.data.role !== undefined && parsed.data.role !== current.role) changes.role = parsed.data.role;
      if (parsed.data.isActive !== undefined && parsed.data.isActive !== current.isActive) changes.isActive = parsed.data.isActive;
      const changedFields = Object.keys(changes);
      if (changedFields.length === 0) {
        return {
          kind: "unchanged" as const,
          user: {
            id: current.id,
            name: current.name,
            email: current.email,
            role: current.role,
            isActive: current.isActive,
            createdAt: current.createdAt,
          },
        };
      }
      if (changes.role === UserRole.TENANT && !current.tenantProfile) {
        return { kind: "tenant-profile-required" as const };
      }

      const changesAccess = "role" in changes || "isActive" in changes;
      if (id === adminId && changesAccess) return { kind: "self-change" as const };

      const losesAdminAccess =
        current.role === UserRole.ADMIN &&
        current.isActive &&
        ((changes.role !== undefined && changes.role !== UserRole.ADMIN) || changes.isActive === false);
      if (losesAdminAccess) {
        const activeAdmins = await transaction.user.count({
          where: { role: UserRole.ADMIN, isActive: true },
        });
        if (activeAdmins <= 1) return { kind: "last-admin" as const };
      }

      const user = await transaction.user.update({
        where: { id },
        data: {
          ...changes,
          sessionVersion: { increment: 1 },
        },
        select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
      });
      await transaction.adminAuditLog.create({
        data: {
          actorId: adminId,
          targetId: id,
          action: "USER_UPDATED",
          changes: JSON.stringify(changedFields),
        },
      });
      return { kind: "updated" as const, user };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (result.kind === "not-found") return NextResponse.json({ error: "Akaunti haijapatikana." }, { status: 404 });
    if (result.kind === "tenant-profile-required") {
      return NextResponse.json({ error: "Akaunti ya mpangaji lazima ianzishwe kupitia mwaliko wa upangaji." }, { status: 409 });
    }
    if (result.kind === "self-change") return NextResponse.json({ error: "Huwezi kubadili jukumu au kuzima akaunti yako mwenyewe." }, { status: 409 });
    if (result.kind === "last-admin") return NextResponse.json({ error: "Lazima kuwe na angalau msimamizi mmoja aliye hai." }, { status: 409 });
    return NextResponse.json({ user: result.user });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Barua pepe hii tayari inatumika." }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "Akaunti imebadilishwa kwa wakati mmoja. Jaribu tena." }, { status: 409 });
    }
    console.error("Failed to update user from admin directory:", error);
    return NextResponse.json({ error: "Imeshindikana kuhifadhi mabadiliko ya akaunti." }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const adminId = await getAuthenticatedUserId(UserRole.ADMIN);
  if (!adminId) return NextResponse.json({ error: "Huna ruhusa ya kusimamia watumiaji." }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Thibitisha barua pepe sahihi ya mwenye nyumba." }, { status: 400 });
  }
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Thibitisha barua pepe sahihi ya mwenye nyumba." }, { status: 400 });
  }

  const { id } = await params;
  try {
    const result = await prisma.$transaction(async (transaction) => {
      const target = await transaction.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          tenants: { select: { userId: true } },
        },
      });
      if (!target) return { kind: "not-found" as const };
      if (target.role === UserRole.ADMIN) return { kind: "admin-protected" as const };
      if (target.role !== UserRole.LANDLORD) return { kind: "not-landlord" as const };
      if (target.email.toLowerCase() !== parsed.data.confirmEmail) return { kind: "confirmation-required" as const };

      const linkedTenantIds = [...new Set(target.tenants.flatMap((tenant) => tenant.userId ? [tenant.userId] : []))];
      const linkedTenantUsers = linkedTenantIds.length > 0
        ? await transaction.user.findMany({
          where: { id: { in: linkedTenantIds }, role: UserRole.TENANT },
          select: { id: true, _count: { select: { buildings: true, tenants: true } } },
        })
        : [];
      if (linkedTenantUsers.some((user) => user._count.buildings > 0 || user._count.tenants > 0)) {
        return { kind: "tenant-account-has-data" as const };
      }

      await transaction.adminAuditLog.create({
        data: {
          actorId: adminId,
          targetId: target.id,
          action: "LANDLORD_DELETED",
          changes: JSON.stringify({ email: target.email }),
        },
      });
      await transaction.payment.deleteMany({ where: { lease: { tenant: { ownerId: target.id } } } });
      await transaction.paymentReceipt.deleteMany({ where: { lease: { tenant: { ownerId: target.id } } } });
      await transaction.lease.deleteMany({ where: { tenant: { ownerId: target.id } } });
      await transaction.tenant.deleteMany({ where: { ownerId: target.id } });
      await transaction.tenantInvitation.deleteMany({ where: { ownerId: target.id } });
      await transaction.building.deleteMany({ where: { ownerId: target.id } });
      if (linkedTenantUsers.length > 0) {
        await transaction.user.deleteMany({
          where: { id: { in: linkedTenantUsers.map((user) => user.id) }, role: UserRole.TENANT },
        });
      }
      await transaction.user.delete({ where: { id: target.id } });
      return { kind: "deleted" as const, name: target.name };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (result.kind === "not-found") return NextResponse.json({ error: "Akaunti haijapatikana." }, { status: 404 });
    if (result.kind === "admin-protected") return NextResponse.json({ error: "Akaunti za wasimamizi haziwezi kufutwa." }, { status: 409 });
    if (result.kind === "not-landlord") return NextResponse.json({ error: "Akaunti hii si ya mwenye nyumba." }, { status: 409 });
    if (result.kind === "confirmation-required") return NextResponse.json({ error: "Thibitisha barua pepe sahihi ya mwenye nyumba." }, { status: 400 });
    if (result.kind === "tenant-account-has-data") {
      return NextResponse.json({ error: "Akaunti ya mpangaji inayohusiana ina data nyingine. Futa au hamisha data hiyo kwanza." }, { status: 409 });
    }
    return NextResponse.json({ deleted: true, name: result.name });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "Akaunti imebadilishwa kwa wakati mmoja. Jaribu tena." }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return NextResponse.json({ error: "Akaunti haijapatikana." }, { status: 404 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return NextResponse.json({ error: "Imeshindikana kufuta akaunti ya mwenye nyumba." }, { status: 409 });
    }
    console.error("Failed to delete landlord from admin directory:", error);
    return NextResponse.json({ error: "Imeshindikana kufuta akaunti ya mwenye nyumba." }, { status: 500 });
  }
}
