import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "../../../../packages/db/src/client";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 64);
  if (q.length < 2) return NextResponse.json({ games: [], servers: [] });
  const like = `%${q}%`;
  try {
    const gr = await db.execute(sql`
      SELECT game_id AS id, slug, name, cover_image, server_count, total_players
      FROM game_catalog_cache
      WHERE name ILIKE ${like} OR slug ILIKE ${like}
      ORDER BY server_count DESC, total_players DESC
      LIMIT 6
    `);
    const sr = await db.execute(sql`
      SELECT server_id AS id, payload
      FROM server_catalog_cache
      WHERE payload->>'name' ILIKE ${like}
         OR payload->>'address' ILIKE ${like}
         OR payload->>'game_name' ILIKE ${like}
      ORDER BY rank ASC
      LIMIT 8
    `);
    const games = (((gr as any).rows ?? gr) as any[]).map((r) => ({
      id: String(r.id), slug: String(r.slug), name: String(r.name),
      cover: r.cover_image ?? null,
      server_count: Number(r.server_count ?? 0), total_players: Number(r.total_players ?? 0),
    }));
    const servers = (((sr as any).rows ?? sr) as any[]).map((r) => {
      const p = r.payload ?? {};
      return {
        id: String(p.id ?? r.id), name: String(p.name ?? "Сервер"),
        address: String(p.address ?? ""), port: Number(p.port ?? 0),
        game_name: p.game_name ?? null, game_cover: p.game_cover ?? null,
        players: Number(p.current_players ?? 0), max_players: Number(p.max_players ?? 0),
        status: String(p.status ?? "offline"), map: p.map ?? null,
        ping: p.ping_ms == null ? null : Number(p.ping_ms),
        votes: Number(p.votes ?? 0), vip: p.is_vip === true,
      };
    });
    return NextResponse.json({ games, servers }, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" } });
  } catch {
    return NextResponse.json({ games: [], servers: [], error: "SEARCH_UNAVAILABLE" }, { status: 200 });
  }
}