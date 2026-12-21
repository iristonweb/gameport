import { NextResponse } from "next/server";
import { and, desc, eq, gt } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../../packages/db/src/client";
import { serverBoosts, servers } from "../../../../../packages/db/src/schema";
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { headers } from "next/headers";
export const dynamic = "force-dynamic";
export async function GET() {
  // gp:anon-rate-limit
    const __h = await headers();
    const __ip = __h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? (__h.get("x-real-ip") ?? "unknown");
    if (!(await rateLimit("api:api:v1:1:server:boosts:" + sha256(__ip), 120, 60000))) {
      return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
    }

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const rows = await db
    .select({
      serverId: serverBoosts.serverId,
      endsAt: serverBoosts.endsAt,
      name: servers.name,
    })
    .from(serverBoosts)
    .leftJoin(servers, eq(serverBoosts.serverId, servers.id))
    .where(and(
      eq(serverBoosts.userId, user.id),
      eq(serverBoosts.status, "active"),
      gt(serverBoosts.endsAt, new Date())
    ))
    .orderBy(desc(serverBoosts.endsAt))
    .limit(100);
  return NextResponse.json({
    boosts: rows.map((r) => ({
      serverId: r.serverId,
      endsAt: r.endsAt.toISOString(),
      name: r.name ?? "Сервер",
    })),
  });
}