import { NextRequest, NextResponse } from "next/server";
import { asc, eq, gte } from "drizzle-orm";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../../packages/db/src/client";
import { games, servers, wipes } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? "unknown";
  if (!(await rateLimit("api:v1.1:wipes:upcoming:" + sha256(ip), 120, 60000))) {
    return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
  }
  try {
    const now = new Date();
    const rows = await db
      .select({
        id: wipes.id,
        serverId: servers.id,
        server: servers.name,
        game: games.name,
        gameSlug: games.slug,
        wipeDate: wipes.wipeDate,
        type: wipes.type,
      })
      .from(wipes)
      .innerJoin(servers, eq(wipes.serverId, servers.id))
      .leftJoin(games, eq(servers.gameId, games.id))
      .where(gte(wipes.wipeDate, now))
      .orderBy(asc(wipes.wipeDate))
      .limit(6);
    const items = rows.map((r) => ({
      id: r.id,
      serverId: r.serverId,
      server: r.server,
      game: (r.game ?? "DAYZ").toUpperCase(),
      gameSlug: r.gameSlug ?? "dayz",
      when: new Date(r.wipeDate).toISOString(),
      type: r.type ?? "full",
    }));
    return NextResponse.json({ ok: true, items }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, items: [] }, { headers: { "Cache-Control": "no-store" } });
  }
}