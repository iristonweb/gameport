import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, SESSION_COOKIE } from "@/lib/auth/session";
const securityHeaders: Record<string, string> = {
  "Content-Security-Policy-Report-Only": [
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
  ].join("; "),
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
};
function withSecurityHeaders<T extends Response>(response: T): T {
  for (const [key, value] of Object.entries(securityHeaders)) {
    response.headers.set(key, value);
  }
  return response;
}
// --- GAMEPORT edge guard: /api/cron/* and /api/diag/* require secrets ---
type ProtectedKind = "cron" | "diag";
function getProtectedKind(pathname: string): ProtectedKind | null {
  const p = pathname.toLowerCase();
  if (p.startsWith("/api/cron")) return "cron";
  if (p.startsWith("/api/diag")) return "diag";
  return null;
}
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function readSecret(headers: Headers, names: string[]): string | null {
  for (const name of names) {
    const value = headers.get(name);
    if (value) return value.trim();
  }
  const authorization = headers.get("authorization");
  if (authorization && authorization.toLowerCase().startsWith("bearer ")) {
    return authorization.slice(7).trim();
  }
  return null;
}
function protectEndpoint(req: NextRequest): Response | null {
  const kind = getProtectedKind(req.nextUrl.pathname);
  if (!kind) return null;
  const expected = (kind === "cron" ? process.env.CRON_SECRET : process.env.DIAG_SECRET) ?? "";
  const provided = readSecret(req.headers, kind === "cron" ? ["x-cron-secret"] : ["x-diag-secret"]) ?? "";
  const isProduction = (process.env.NODE_ENV ?? "development") === "production";
  const allowInsecure = process.env.ALLOW_INSECURE_PROTECTED_ENDPOINTS === "1";
  let allowed = false;
  let reason = "secret_mismatch";
  if (!expected) {
    allowed = !isProduction || allowInsecure;
    reason = allowed ? "secret_not_configured_insecure_allowed" : "secret_not_configured";
  } else if (!provided) {
    reason = "secret_missing";
  } else if (constantTimeEqual(provided, expected)) {
    allowed = true;
    reason = "ok";
  }
  if (allowed) return null;
  return NextResponse.json({ error: "forbidden", reason }, { status: 403 });
}
const noStorePrefixes = [
  "/api/auth",
  "/api/admin",
  "/api/diag",
  "/api/cron",
  "/api/v1.1/shop",
  "/api/v1.1/billing",
  "/api/v1.1/wallet",
  "/dashboard",
  "/admin",
];
function finalize<T extends Response>(response: T, pathname: string): T {
  withSecurityHeaders(response);
  const lp = pathname.toLowerCase();
  if (noStorePrefixes.some((p) => lp.startsWith(p))) {
    response.headers.set("Cache-Control", "no-store, max-age=0");
  }
  return response;
}
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const denied = protectEndpoint(req);
  if (denied) return finalize(denied, pathname);
  if (pathname === "/api/v1.1/me/avatar" || pathname.startsWith("/api/v1.1/me/avatar/")) {
    return finalize(
      NextResponse.json(
        {
          error: "AVATAR_UPLOAD_DISABLED",
          message: "GAMEPORT uses Steam avatars. Custom avatar upload is disabled.",
        },
        {
          status: 410,
          headers: {
            "cache-control": "no-store",
            "x-gameport-avatar-disabled": "1",
          },
        }
      ),
      pathname
    );
  }
  if (pathname.startsWith("/dashboard")) {
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    const user = token ? await verifySessionToken(token) : null;
    if (!user) {
      const login = new URL("/login", req.url);
      login.searchParams.set("next", pathname);
      return finalize(NextResponse.redirect(login), pathname);
    }
  }
  return finalize(NextResponse.next(), pathname);
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|icon.svg).*)",
  ],
};