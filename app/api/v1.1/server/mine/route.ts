import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../../packages/db/src/client";
import { servers, serverClaims } from "../../../../../packages/db/src/schema";
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { headers } from "next/headers";
export const dynamic = "force-dynamic";
export async function GET() {
  // gp:anon-rate-limit
    const __h = await headers();
    const __ip = __h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? (__h.get("x-real-ip") ?? "unknown");
    if (!(await rateLimit("api:api:v1:1:server:mine:" + sha256(__ip), 120, 60000))) {
      return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
    }

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const claims = await db.select({ serverId: serverClaims.serverId }).from(serverClaims).where(eq(serverClaims.userId, user.id));
  const ids = claims.map((c) => c.serverId);
  if (ids.length === 0) return NextResponse.json({ servers: [] });
  const rows = await db.select({ id: servers.id, name: servers.name, address: servers.address, port: servers.port }).from(servers).where(inArray(servers.id, ids));
  return NextResponse.json({ servers: rows });
}