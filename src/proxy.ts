import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Pengalihan cepat berdasarkan ada tidaknya cookie sesi. Ini bukan lapisan keamanan:
 * keabsahan sesi dan izin dicek ulang di setiap halaman dan endpoint.
 */
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/projects/:path*",
    "/tasks/:path*",
    "/activities/:path*",
    "/messages/:path*",
    "/team-members/:path*",
    "/calendar/:path*",
    "/goals/:path*",
    "/settings/:path*",
    "/help/:path*",
    "/admin/:path*",
  ],
};
