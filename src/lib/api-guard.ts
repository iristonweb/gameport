import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { authenticateApiKey } from "@/lib/apikeys";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
export type PublicGuardOk = {
  ok: true;
  authenticated: boolean;
  serverId: string | null;
};
export type PublicGuardFail = {
  ok: false;
  response: NextResponse;
};
export type PublicGuardResult = PublicGuardOk | PublicGuardFail;
export async function guardPublicRead(
  route: string,
  options?: { anon?: number; auth?: number; windowMs?: number }
): Promise<PublicGuardResult> {
  const h = await headers();
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    (h.get("x-real-ip") ?? "unknown");
  const authHeader = h.get("authorization");
  const apiKeyHeader = h.get("x-api-key");
  let key: { serverId: string; userId: string; prefix: string } | null = null;
  if (authHeader || apiKeyHeader) {
    key = await authenticateApiKey(authHeader, apiKeyHeader);
    if (!key) {
      return {
        ok: false,
        response: NextResponse.json({ error: "INVALID_API_KEY" }, { status: 401 }),
      };
    }
  }
  const windowMs = options?.windowMs ?? 60000;
  const limit = key ? (options?.auth ?? 1000) : (options?.anon ?? 120);
  const bucket = key ? "key:" + key.serverId : "ip:" + sha256(ip);
  if (!(await rateLimit("api:" + route + ":" + bucket, limit, windowMs))) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "RATE_LIMITED", retryAfterMs: windowMs, limit },
        { status: 429 }
      ),
    };
  }
  return {
    ok: true,
    authenticated: !!key,
    serverId: key ? key.serverId : null,
  };
}
