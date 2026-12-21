import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "../../../../packages/db/src/client";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Srv = {
  id: string; name: string; address: string; port: number;
  game_name: string | null; game_cover: string | null;
  players: number; max_players: number; status: string;
  map: string | null; ping: number | null; votes: number; vip: boolean; suspect: boolean;
};

export async function GET(req: NextRequest) {
  const reqIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("api:v1.1:api:v1:1:search:" + sha256(reqIp), 120, 60000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }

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
    const games = (((gr as any).rows ?? gr) as any[]).map((r) => ({
      id: String(r.id), slug: String(r.slug), name: String(r.name),
      cover: r.cover_image ?? null,
      server_count: Number(r.server_count ?? 0), total_players: Number(r.total_players ?? 0),
    }));

    const sr = await db.execute(sql`
      SELECT payload FROM server_catalog_cache
      WHERE payload->>'name' ILIKE ${like}
         OR payload->>'address' ILIKE ${like}
         OR payload->>'game_name' ILIKE ${like}
      ORDER BY rank ASC LIMIT 8
    `);
    const servers: Srv[] = (((sr as any).rows ?? sr) as any[]).map((r) => {
      const p = r.payload ?? {};
      return {
        id: String(p.id ?? ""), name: String(p.name ?? "Сервер"),
        address: String(p.address ?? ""), port: Number(p.port ?? 0),
        game_name: p.game_name ?? null, game_cover: p.game_cover ?? null,
        players: Number(p.current_players ?? 0), max_players: Number(p.max_players ?? 0),
        status: String(p.status ?? "offline"), map: p.map ?? null,
        ping: p.ping_ms == null ? null : Number(p.ping_ms),
        votes: Number(p.votes ?? 0), vip: p.is_vip === true, suspect: p.players_suspect === true,
      };
    }).filter((s) => s.id);

    if (servers.length < 8) {
      const have = new Set(servers.map((s) => s.id));
      const lr = await db.execute(sql`
        SELECT s.id, s.name, s.address, s.port, s.current_players, s.max_players,
               s.status, s.map, s.ping_ms, s.votes, s.is_vip, s.players_suspect,
               g.name AS game_name, g.cover_image AS game_cover
        FROM servers s LEFT JOIN games g ON g.id = s.game_id
        WHERE (s.name ILIKE ${like} OR s.address ILIKE ${like} OR g.name ILIKE ${like})
          AND s.status = 'online'
        ORDER BY CASE WHEN s.players_suspect THEN 1 ELSE 0 END, s.current_players DESC
        LIMIT 16
      `);
      for (const r of (((lr as any).rows ?? lr) as any[])) {
        const id = String(r.id);
        if (have.has(id)) continue;
        have.add(id);
        servers.push({
          id, name: String(r.name ?? "Сервер"),
          address: String(r.address ?? ""), port: Number(r.port ?? 0),
          game_name: r.game_name ?? null, game_cover: r.game_cover ?? null,
          players: Number(r.current_players ?? 0), max_players: Number(r.max_players ?? 0),
          status: String(r.status ?? "offline"), map: r.map ?? null,
          ping: r.ping_ms == null ? null : Number(r.ping_ms),
          votes: Number(r.votes ?? 0), vip: r.is_vip === true, suspect: r.players_suspect === true,
        });
        if (servers.length >= 8) break;
      }
    }

    return NextResponse.json({ games, servers }, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" } });
  } catch {
    return NextResponse.json({ games: [], servers: [], error: "SEARCH_UNAVAILABLE" }, { status: 200 });
  }
}