import { NextRequest, NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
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
import { diagExpectedSecret } from "./src/lib/security/diag-secret";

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
  const expected = (kind === "cron" ? process.env.CRON_SECRET : diagExpectedSecret(process.env)) ?? "";
  const provided = readSecret(req.headers, kind === "cron" ? ["x-cron-secret"] : ["x-gp-diag", "x-diag-secret"]) ?? "";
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
// --- rate limit: Upstash primary, in-isolate fixed-window fallback ---
let apiLimiter: Ratelimit | null = null;
let webhookLimiter: Ratelimit | null = null;
let rlInit = false;
function initLimiters(): void {
  if (rlInit) return;
  rlInit = true;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return;
  try {
    const redis = new Redis({ url, token });
    apiLimiter = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(60, "60 s"), prefix: "gp:api" });
    webhookLimiter = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(20, "60 s"), prefix: "gp:wh" });
  } catch {
    apiLimiter = null;
    webhookLimiter = null;
  }
}
const memBuckets = new Map<string, { count: number; resetAt: number }>();
function memLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  if (memBuckets.size > 5000) {
    for (const [k, v] of memBuckets) if (now >= v.resetAt) memBuckets.delete(k);
  }
  const b = memBuckets.get(key);
  if (!b || now >= b.resetAt) {
    memBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  b.count += 1;
  return b.count <= max;
}
function tooMany(retryAfter: number): Response {
  return NextResponse.json(
    { error: "rate_limited", retryAfter },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}
async function rateLimit(req: NextRequest): Promise<Response | null> {
  if (req.method !== "POST") return null;
  const pathname = req.nextUrl.pathname;
  if (!pathname.startsWith("/api/")) return null;
  initLimiters();
  const isWebhook = pathname.startsWith("/api/v1.1/webhooks/");
  const limiter = isWebhook ? webhookLimiter : apiLimiter;
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "anon";
  const max = isWebhook ? 20 : 60;
  if (limiter) {
    try {
      const { success, reset } = await limiter.limit(ip);
      if (!success) return tooMany(Math.max(1, Math.ceil((reset - Date.now()) / 1000)));
      return null;
    } catch {
      // fall through to in-isolate fallback
    }
  }
  if (!memLimit((isWebhook ? "wh:" : "api:") + ip, max, 60_000)) return tooMany(60);
  return null;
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
  const limited = await rateLimit(req);
  if (limited) return finalize(limited, pathname);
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