import { NextResponse } from "next/server";
import { asc, eq, gte } from "drizzle-orm";
import { db } from "../../../../../packages/db/src/client";
import { games, servers, wipes } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const now = new Date();
    const rows = await db
      .select({ id: wipes.id, serverId: servers.id, server: servers.name, game: games.name, gameSlug: games.slug, wipeDate: wipes.wipeDate, type: wipes.type })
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
    return NextResponse.json({ ok: true, items });
  } catch {
    return NextResponse.json({ ok: false, items: [] });
  }
}