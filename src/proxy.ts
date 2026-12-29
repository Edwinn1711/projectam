import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

const PROTECTED = [
  "/dashboard",
  "/projects",
  "/tasks",
  "/activities",
  "/messages",
  "/team-members",
  "/calendar",
  "/goals",
  "/settings",
  "/help",
  "/admin",
];

const isDev = process.env.NODE_ENV === "development";

/**
 * Skrip hanya berjalan jika membawa nonce dari request ini, jadi skrip yang disisipkan orang lain
 * tidak dijalankan. Gaya inline tetap diizinkan karena dipakai Sonner, Radix, dan dnd-kit.
 */
function contentSecurityPolicy(nonce: string) {
  return [
    "default-src 'self'",
    // React memakai eval untuk pesan error di mode pengembangan saja.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    // Foto profil dari login Google dan GitHub.
    "img-src 'self' data: https://*.googleusercontent.com https://avatars.githubusercontent.com",
    "font-src 'self'",
    `connect-src 'self'${isDev ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/**
 * Memasang CSP dan mengalihkan pengunjung tanpa cookie sesi. Pengalihan ini bukan lapisan keamanan:
 * keabsahan sesi dan izin dicek ulang di setiap halaman dan endpoint.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isProtected = PROTECTED.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  if (isProtected && !getSessionCookie(request)) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }

  const policy = contentSecurityPolicy(btoa(crypto.randomUUID()));
  // Next.js membaca nonce dari header request, lalu memasangnya di semua skripnya.
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  matcher: "/((?!api/|_next/).*)",
};
