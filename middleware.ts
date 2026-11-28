import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

type Role = "ADMIN" | "LANDLORD" | "TENANT";

const routeRoles: { prefix: string; role: Role }[] = [
  { prefix: "/admin", role: "ADMIN" },
  { prefix: "/api/admin", role: "ADMIN" },
  { prefix: "/dashboard", role: "LANDLORD" },
  { prefix: "/api/buildings", role: "LANDLORD" },
  { prefix: "/api/tenants", role: "LANDLORD" },
  { prefix: "/api/payments", role: "LANDLORD" },
  { prefix: "/api/rooms", role: "LANDLORD" },
  { prefix: "/api/tenant", role: "TENANT" },
  { prefix: "/tenant", role: "TENANT" },
];

function isRoute(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function landingPage(role: string | undefined) {
  if (role === "ADMIN") return "/admin";
  if (role === "TENANT") return "/tenant";
  return "/dashboard";
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const needsAuthentication =
    pathname === "/profile" ||
    routeRoles.some(({ prefix }) => isRoute(pathname, prefix)) ||
    (pathname === "/api/profile");
  if (!needsAuthentication) return NextResponse.next();

  const token = await getToken({ req: request });
  if (!token?.userId || !token.role || token.invalidated) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Ingia kwanza ili kuendelea." }, { status: 401 });
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  const requiredRole = routeRoles.find(({ prefix }) => isRoute(pathname, prefix))?.role;
  if (requiredRole && token.role !== requiredRole) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Huna ruhusa ya kufanya kitendo hiki." }, { status: 403 });
    }
    return NextResponse.redirect(new URL(landingPage(token.role), request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/profile",
    "/admin/:path*",
    "/dashboard/:path*",
    "/tenant/:path*",
    "/api/profile",
    "/api/admin/:path*",
    "/api/buildings/:path*",
    "/api/tenants/:path*",
    "/api/payments/:path*",
    "/api/rooms/:path*",
    "/api/tenant/:path*",
  ],
};
