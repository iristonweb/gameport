import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import crypto from "node:crypto";
import { db } from "../../../../packages/db/src/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const STEAM_LIMIT = 20000;
const BUDGET_MS = 25000;

function auth(req: NextRequest): boolean {
  const s = (process.env.CRON_SECRET ?? "").trim();
  if (s.length < 16) return false;
  const a = req.headers.get("authorization") ?? "";
  const p = (a.startsWith("Bearer ") ? a.slice(7) : req.headers.get("x-cron-secret") ?? "").trim();
  if (!p) return false;
  const x = Buffer.from(p), y = Buffer.from(s);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

type SteamServer = { addr: string; players: number; max_players: number; map?: string; name?: string };

export async function GET(req: NextRequest) {
  if (!auth(req)) return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  const key = (process.env.AUTH_STEAM_API_KEY ?? "").trim();
  if (!key) return NextResponse.json({ ok: false, error: "STEAM_KEY_MISSING" }, { status: 500 });

  const started = Date.now();
  const gamesRes = await db.execute(sql`
    SELECT g.id, g.slug, g.steam_app_id, MIN(s.updated_at) AS oldest
    FROM games g JOIN servers s ON s.game_id = g.id
    WHERE g.steam_app_id IS NOT NULL
    GROUP BY g.id, g.slug, g.steam_app_id
    ORDER BY oldest ASC NULLS FIRST
    LIMIT 8
  `);
  const games = ((gamesRes as any).rows ?? gamesRes) as Array<any>;

  const report: any[] = [];
  let totalMatched = 0, totalOffline = 0;

  for (const g of games) {
    if (Date.now() - started > BUDGET_MS) break;
    const appId = Number(g.steam_app_id);
    if (!Number.isFinite(appId) || appId <= 0) continue;

    let list: SteamServer[] = [];
    try {
      const url = "https://api.steampowered.com/IGameServersService/GetServerList/v1/?key=" + key +
        "&filter=" + encodeURIComponent("\\appid\\" + appId) + "&limit=" + STEAM_LIMIT;
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) { report.push({ game: g.slug, error: "STEAM_HTTP_" + r.status }); continue; }
      const j: any = await r.json();
      list = (j?.response?.servers ?? []) as SteamServer[];
    } catch {
      report.push({ game: g.slug, error: "STEAM_FETCH_FAILED" });
      continue;
    }

    const truncated = list.length >= 10000;
    const byAddr = new Map<string, SteamServer>();
    for (const s of list) if (s?.addr) byAddr.set(String(s.addr), s);

    const oursRes = await db.execute(sql`
      SELECT id, address, port, query_port FROM servers WHERE game_id = ${g.id}::uuid
    `);
    const ours = ((oursRes as any).rows ?? oursRes) as Array<any>;

    const hits: Array<{ id: string; players: number; max: number; map: string | null; name: string | null }> = [];
    const misses: string[] = [];

    for (const s of ours) {
      const a1 = String(s.address) + ":" + String(s.port);
      const a2 = s.query_port ? String(s.address) + ":" + String(s.query_port) : null;
      const m = byAddr.get(a1) ?? (a2 ? byAddr.get(a2) : undefined);
      if (m) {
        const max = Math.max(0, Number(m.max_players ?? 0));
        const raw = Math.max(0, Number(m.players ?? 0));
        hits.push({
          id: String(s.id),
          players: max > 0 ? Math.min(max, raw) : raw,
          max,
          map: m.map ? String(m.map) : null,
          name: m.name ? String(m.name) : null,
        });
      } else {
        misses.push(String(s.id));
      }
    }

    if (hits.length) {
      const vals = sql.join(hits.map(h => sql`(${h.id}::uuid, ${h.players}::int, ${h.max}::int, ${h.map}::text)`), sql`, `);
      await db.execute(sql`
        UPDATE servers s
        SET status = 'online', current_players = v.players, max_players = v.max,
            map = COALESCE(v.map, s.map), updated_at = now()
        FROM (VALUES ${vals}) AS v(id, players, max, map)
        WHERE s.id = v.id
      `);
      await db.execute(sql`
        INSERT INTO server_status_snapshots (server_id, players, status, ping_ms)
        SELECT v.id, v.players, 'online', NULL FROM (VALUES ${vals}) AS v(id, players, max, map)
      `);
    }

    if (!truncated && misses.length) {
      const ids = sql.join(misses.map(id => sql`${id}::uuid`), sql`, `);
      await db.execute(sql`
        UPDATE servers SET status = 'offline', current_players = 0, updated_at = now()
        WHERE id IN (${ids})
      `);
      totalOffline += misses.length;
    } else if (misses.length) {
      const ids = sql.join(misses.map(id => sql`${id}::uuid`), sql`, `);
      await db.execute(sql`UPDATE servers SET updated_at = now() WHERE id IN (${ids})`);
    }

    totalMatched += hits.length;
    report.push({ game: g.slug, steam: list.length, truncated, matched: hits.length, missed: misses.length });
  }

  try { await db.execute(sql`DELETE FROM server_status_snapshots WHERE timestamp < now() - interval '7 days'`); } catch {}

  return NextResponse.json({
    ok: true, mode: "steam-web-api", games: report,
    matched: totalMatched, offlined: totalOffline, totalMs: Date.now() - started,
  });
}