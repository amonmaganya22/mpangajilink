import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { getAuthenticatedUserId } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const adminId = await getAuthenticatedUserId(UserRole.ADMIN);
  if (!adminId) return NextResponse.json({ error: "Huna ruhusa ya kuona watumiaji." }, { status: 403 });

  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  const where = query
    ? { OR: [{ name: { contains: query, mode: "insensitive" as const } }, { email: { contains: query, mode: "insensitive" as const } }] }
    : {};
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: 100,
    }),
    prisma.user.count({ where }),
  ]);
  return NextResponse.json({ users, total });
}
