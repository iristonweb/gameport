import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, SESSION_COOKIE } from "@/lib/auth/session";

const securityHeaders: Record<string, string> = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https:",
    "style-src 'self' 'unsafe-inline' https:",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https:",
    "connect-src 'self' https: wss:",
    "frame-ancestors 'self' https:",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
};

function withSecurityHeaders<T extends Response>(response: T): T {
  for (const [key, value] of Object.entries(securityHeaders)) {
    response.headers.set(key, value);
  }

  return response;
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/api/v1.1/me/avatar" || pathname.startsWith("/api/v1.1/me/avatar/")) {
    return withSecurityHeaders(NextResponse.json(
      { error: "AVATAR_UPLOAD_DISABLED", message: "GAMEPORT использует Steam-аватар. Загрузка своего аватара отключена." },
      { status: 410, headers: { "cache-control": "no-store", "x-gameport-avatar-disabled": "1" } }
    ));
  }
  if (pathname.startsWith("/dashboard")) {
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    const user = token ? await verifySessionToken(token) : null;
    if (!user) {
      const login = new URL("/login", req.url);
      login.searchParams.set("next", pathname);
      return withSecurityHeaders(NextResponse.redirect(login));
    }
  }
  return withSecurityHeaders(NextResponse.next());
}
export const config = {
  matcher: ["/dashboard/:path*", "/api/v1.1/me/avatar", "/api/v1.1/me/avatar/:path*"],
};