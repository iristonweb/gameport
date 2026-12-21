import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { requireRealSteam } from "@/lib/auth/guard";
import { db } from "../../../../../packages/db/src/client";
import { serverClaims } from "../../../../../packages/db/src/schema";
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { headers } from "next/headers";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET() {
  // gp:anon-rate-limit
    const __h = await headers();
    const __ip = __h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? (__h.get("x-real-ip") ?? "unknown");
    if (!(await rateLimit("api:api:v1:1:server:claims:" + sha256(__ip), 120, 60000))) {
      return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
    }

  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const rows = await db.select().from(serverClaims).where(eq(serverClaims.userId, user.id));
  return NextResponse.json({ claims: rows });
}