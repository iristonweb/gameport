import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import crypto from "node:crypto";
import { db } from "../../../../packages/db/src/client";
import { TIERS } from "@/lib/premium";
import { RATING_SQL, SUSPECT_SQL } from "@/lib/rating";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function authorized(req: NextRequest): boolean {
  const secret = (process.env.CRON_SECRET ?? "").trim();
  if (secret.length < 16) return false;
  const auth = req.headers.get("authorization") ?? "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const provided = bearer || (req.headers.get("x-cron-secret") ?? "").trim();
  if (!provided) return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(secret, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
async function logRun(status: string, detail: string): Promise<void> {
  try {
    await db.execute(sql`
      INSERT INTO worker_runs (job, status, finished_at, "rows")
      VALUES ('refresh-cache', ${status}, now(), jsonb_build_object('detail', ${detail}))
    `);
  } catch {}
}
export async function GET(req: NextRequest): Promise<NextResponse> {
  if (!authorized(req)) return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  const started = Date.now();
  try {
    // Помечаем аномальный онлайн: >=150 игроков И выше разумного потолка игры.
    await db.execute(sql`
      UPDATE servers s SET players_suspect = (
        s.current_players >= 150 AND s.current_players > CASE g.slug
          WHEN 'cs16' THEN 64 WHEN 'css' THEN 64 WHEN 'cs2' THEN 64
          WHEN 'tf2' THEN 64 WHEN 'l4d2' THEN 32 WHEN 'gmod' THEN 128
          WHEN 'rust' THEN 2000 WHEN 'dayz' THEN 127 WHEN 'arma3' THEN 200
          WHEN 'hll' THEN 100 WHEN 'squad' THEN 100 WHEN 'postscriptum' THEN 100
          WHEN 'mordhau' THEN 80 WHEN 'chivalry2' THEN 64 WHEN 'insurgency' THEN 64
          WHEN 'nmrih' THEN 16 WHEN 'svencoop' THEN 32 WHEN 'kf2' THEN 32
          WHEN 'ns2' THEN 32 WHEN 'rs2' THEN 64 WHEN 'ro2' THEN 64
          WHEN 'blackmesa' THEN 32 WHEN 'drg' THEN 8 WHEN 'ror2' THEN 16
          ELSE 256 END
      )
      FROM games g
      WHERE g.id = s.game_id AND s.status = 'online'
    `);
    await db.execute(sql`UPDATE servers SET players_suspect = false WHERE status <> 'online'`);
    await db.execute(sql.raw(RATING_SQL));
    await db.execute(sql`
      INSERT INTO home_stats_cache (id, total_servers, total_players, active_servers, updated_at)
      SELECT 1, COUNT(*)::int,
             COALESCE(SUM(current_players) FILTER (WHERE NOT players_suspect), 0)::int,
             COUNT(*) FILTER (WHERE status='online')::int, now()
      FROM servers
      ON CONFLICT (id) DO UPDATE SET
        total_servers = EXCLUDED.total_servers, total_players = EXCLUDED.total_players,
        active_servers = EXCLUDED.active_servers, updated_at = now();
    `);
    await db.execute(sql`
      INSERT INTO game_catalog_cache (game_id, slug, name, cover_image, server_count, total_players, is_featured, updated_at)
      SELECT g.id::text, g.slug, g.name, g.cover_image,
             COUNT(s.id)::int,
             COALESCE(SUM(s.current_players) FILTER (WHERE NOT s.players_suspect), 0)::int,
             COALESCE(g.is_featured,false), now()
      FROM games g LEFT JOIN servers s ON s.game_id = g.id
      GROUP BY g.id, g.slug, g.name, g.cover_image, g.is_featured
      ON CONFLICT (game_id) DO UPDATE SET
        slug = EXCLUDED.slug, name = EXCLUDED.name, cover_image = EXCLUDED.cover_image,
        server_count = EXCLUDED.server_count, total_players = EXCLUDED.total_players,
        is_featured = EXCLUDED.is_featured, updated_at = now();
    `);
    await db.execute(sql`DELETE FROM server_catalog_cache;`);
    await db.execute(sql`
      WITH per_game AS (
        SELECT
          s.id::text AS server_id,
          jsonb_build_object(
            'id', s.id, 'name', s.name, 'address', s.address, 'port', s.port,
            'status', s.status, 'current_players', CASE WHEN COALESCE(s.max_players,0) > 0 THEN LEAST(COALESCE(s.current_players,0), s.max_players) ELSE COALESCE(s.current_players,0) END, 'max_players', s.max_players,
            'map', s.map, 'game_mode', s.game_mode, 'votes', s.votes, 'ping_ms', s.ping_ms,
            'is_vip', s.is_vip, 'logo', s.logo, 'banner', s.banner, 'activity_score', s.activity_score,
            'players_suspect', s.players_suspect,
            'game_name', g.name, 'game_cover', g.cover_image
          ) AS payload,
          ROW_NUMBER() OVER (
            PARTITION BY s.game_id
            ORDER BY
              CASE WHEN s.players_suspect THEN 1 ELSE 0 END,
              CASE WHEN s.status = 'online' THEN 0 ELSE 1 END,
              COALESCE(s.activity_score, 0) DESC,
              COALESCE(s.current_players, 0) DESC,
              COALESCE(s.votes, 0) DESC,
              s.updated_at DESC
          ) AS rn,
          COALESCE(SUM(s.current_players) FILTER (WHERE NOT s.players_suspect) OVER (PARTITION BY s.game_id), 0) AS game_players,
          CASE WHEN s.players_suspect THEN 0 ELSE COALESCE(s.current_players,0) END AS cur_players
        FROM servers s
        LEFT JOIN games g ON g.id = s.game_id
        WHERE COALESCE(s.max_players, 0) > 0 AND s.status <> 'maintenance'
      )
      INSERT INTO server_catalog_cache (server_id, rank, payload, updated_at)
      SELECT server_id,
             (ROW_NUMBER() OVER (ORDER BY rn ASC, game_players DESC, cur_players DESC))::int,
             payload, now()
      FROM per_game
      WHERE rn <= 60
      LIMIT 2000
      ON CONFLICT (server_id) DO UPDATE SET
        rank = EXCLUDED.rank, payload = EXCLUDED.payload, updated_at = now();
    `);
    const tierKeys = Object.keys(TIERS);
    if (tierKeys.length > 0) {
      const cases = sql.join(tierKeys.map((k) => sql`WHEN ${k} THEN ${Number((TIERS as Record<string, any>)[k]?.bonusVotes ?? 0)}`), sql` `);
      await db.execute(sql`
        UPDATE users SET bonus_votes = CASE premium_tier ${cases} ELSE 0 END
        WHERE bonus_votes <> (CASE premium_tier ${cases} ELSE 0 END)
      `);
    }
    await logRun("ok", String(Date.now() - started));
    return NextResponse.json({ ok: true, durationMs: Date.now() - started });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    await logRun("error", message.slice(0, 300));
    return NextResponse.json({ ok: false, error: message.slice(0, 300) }, { status: 500 });
  }
}