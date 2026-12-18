import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import crypto from "node:crypto";
import { db } from "../../../../packages/db/src/client";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function authorized(req: NextRequest): boolean {
  const secret = (process.env.CRON_SECRET ?? "").trim();
  if (secret.length < 16) return false;
  const auth = req.headers.get("authorization") ?? "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const header = (req.headers.get("x-cron-secret") ?? "").trim();
  const provided = bearer || header;
  if (!provided) return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(secret, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
export async function GET(req: NextRequest): Promise<NextResponse> {
  if (!authorized(req)) {
    return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  }
  const started = Date.now();
  try {
    await db.execute(sql`
      INSERT INTO home_stats_cache (id, total_servers, total_players, active_servers, updated_at)
      SELECT
        1,
        COUNT(*)::int,
        COALESCE(SUM(current_players), 0)::int,
        COUNT(*) FILTER (WHERE status = 'online')::int,
        now()
      FROM servers
      ON CONFLICT (id) DO UPDATE SET
        total_servers = EXCLUDED.total_servers,
        total_players = EXCLUDED.total_players,
        active_servers = EXCLUDED.active_servers,
        updated_at = now();
    `);
    await db.execute(sql`
      INSERT INTO game_catalog_cache (
        game_id,
        slug,
        name,
        cover_image,
        server_count,
        total_players,
        is_featured,
        updated_at
      )
      SELECT
        g.id::text,
        g.slug,
        g.name,
        g.cover_image,
        COUNT(s.id)::int,
        COALESCE(SUM(s.current_players), 0)::int,
        COALESCE(g.is_featured, false),
        now()
      FROM games g
      LEFT JOIN servers s ON s.game_id = g.id
      GROUP BY g.id, g.slug, g.name, g.cover_image, g.is_featured
      ON CONFLICT (game_id) DO UPDATE SET
        slug = EXCLUDED.slug,
        name = EXCLUDED.name,
        cover_image = EXCLUDED.cover_image,
        server_count = EXCLUDED.server_count,
        total_players = EXCLUDED.total_players,
        is_featured = EXCLUDED.is_featured,
        updated_at = now();
    `);
    await db.execute(sql`
      DELETE FROM server_catalog_cache;
    `);
    await db.execute(sql`
      WITH scored AS (
        SELECT
          s.id::text AS server_id,
          jsonb_build_object(
            'id', s.id,
            'name', s.name,
            'address', s.address,
            'port', s.port,
            'status', s.status,
            'current_players', s.current_players,
            'max_players', s.max_players,
            'map', s.map,
            'game_mode', s.game_mode,
            'votes', s.votes,
            'ping_ms', s.ping_ms,
            'is_vip', s.is_vip,
            'logo', s.logo,
            'banner', s.banner,
            'activity_score', s.activity_score,
            'game_name', g.name,
            'game_cover', g.cover_image
          ) AS payload,
          ROW_NUMBER() OVER (
            ORDER BY
              CASE WHEN s.status = 'online' THEN 0 ELSE 1 END,
              COALESCE(s.activity_score, 0) DESC,
              COALESCE(s.current_players, 0) DESC,
              COALESCE(s.votes, 0) DESC,
              s.updated_at DESC
          ) AS rank
        FROM servers s
        LEFT JOIN games g ON g.id = s.game_id
        WHERE COALESCE(s.max_players, 0) > 0
          AND s.status <> 'maintenance'
      )
      INSERT INTO server_catalog_cache (server_id, rank, payload, updated_at)
      SELECT server_id, rank, payload, now()
      FROM scored
      WHERE rank <= 500
      ON CONFLICT (server_id) DO UPDATE SET
        rank = EXCLUDED.rank,
        payload = EXCLUDED.payload,
        updated_at = now();
    `);
    await db.execute(sql`
      INSERT INTO worker_runs (job, status, finished_at, rows)
      VALUES (
        'refresh-cache',
        'ok',
        now(),
        jsonb_build_object('duration_ms', ${String(Date.now() - started)})
      );
    `);
    return NextResponse.json({
      ok: true,
      durationMs: Date.now() - started,
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    try {
      await db.execute(sql`
        INSERT INTO worker_runs (job, status, finished_at, error)
        VALUES (
          'refresh-cache',
          'error',
          now(),
          ${String(message).slice(0, 500)}
        );
      `);
    } catch {
      // ignore secondary logging failure
    }
    return NextResponse.json(
      {
        ok: false,
        error: message.slice(0, 300),
      },
      { status: 500 }
    );
  }
}