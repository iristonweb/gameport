import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import crypto from "node:crypto";
import { db } from "../../../../packages/db/src/client";
import { probeA2s } from "@/lib/diag/a2s-probe";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
const GD: Record<string, string> = {
  rust: "rust", cs2: "csgo", csgo: "csgo", css: "css", cs16: "cs16",
  dayz: "dayz", ark: "arkse", "7dtd": "7d2d", "project-zomboid": "projectzomboid",
  unturned: "unturned", valheim: "valheim", gmod: "garrysmod", tf2: "tf2",
  l4d2: "l4d2", squad: "squad", arma3: "arma3", insurgency: "insurgency",
  mordhau: "mordhau", ns2: "ns2", svencoop: "svencoop", zps: "zps", nmrih: "nmrih",
  kf2: "killingfloor2", barotrauma: "barotrauma", spaceengineers: "spaceengineers",
  dst: "dontstarvetogether", starbound: "starbound", terraria: "terraria",
  factorio: "factorio", satisfactory: "satisfactory", scum: "scum",
  vrising: "vrising", enshrouded: "enshrouded", palworld: "palworld",
  theforest: "theforest", sons: "sonsoftheforest", grounded: "grounded",
  raft: "raft", subnautica: "subnautica", conan: "conanexiles",
  hll: "hellletloose", postscriptum: "postscriptum", rs2: "risingstorm2",
  ro2: "redorchestra2", blackmesa: "blackmesa", drg: "deeprockgalactic",
  ror2: "riskofrain2", chivalry2: "chivalry2", enlisted: "enlisted",
};
function auth(req: NextRequest): boolean {
  const s = (process.env.CRON_SECRET ?? "").trim();
  if (s.length < 16) return false;
  const a = req.headers.get("authorization") ?? "";
  const p = (a.startsWith("Bearer ") ? a.slice(7) : req.headers.get("x-cron-secret") ?? "").trim();
  if (!p) return false;
  const x = Buffer.from(p), y = Buffer.from(s);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
type Hit = { id: string; cur: number; mx: number; mp: string | null; pg: number | null };
export async function GET(req: NextRequest) {
  if (!auth(req)) return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  const started = Date.now();
  const size = Math.min(250, Math.max(10, Number(req.nextUrl.searchParams.get("size") ?? 200)));
  const res = await db.execute(sql`
    SELECT s.id, s.address, s.port, s.query_port, g.slug
    FROM servers s JOIN games g ON g.id = s.game_id
    ORDER BY s.updated_at ASC NULLS FIRST
    LIMIT ${size}
  `);
  const rows = ((res as any).rows ?? res) as Array<any>;
  const hits: Hit[] = [];
  const dead: string[] = [];
  let skipped = 0;
  const queue = [...rows];
  async function worker() {
    while (queue.length) {
      const r = queue.shift();
      if (!r) break;
      const type = GD[String(r.slug ?? "")];
      if (!type) { skipped++; continue; }
      const port = Number(r.query_port ?? r.port);
      const out = await probeA2s({ type, host: String(r.address), port, label: r.address + ":" + port }, 1500);
      if (out.ok) {
        const mx = Math.max(0, Number(out.maxPlayers ?? 0));
        const raw = Math.max(0, Number(out.players ?? 0));
        hits.push({ id: String(r.id), cur: mx > 0 ? Math.min(mx, raw) : raw, mx, mp: out.map ?? null, pg: out.ping ?? null });
      } else {
        dead.push(String(r.id));
      }
    }
  }
  await Promise.all(Array.from({ length: 40 }, worker));
  const pollMs = Date.now() - started;
  if (hits.length) {
    const vals = sql.join(hits.map(h => sql`(${h.id}::uuid, ${h.cur}::int, ${h.mx}::int, ${h.mp}::text, ${h.pg}::int)`), sql`, `);
    await db.execute(sql`
      UPDATE servers s
      SET status = 'online', current_players = v.cur, max_players = v.mx,
          map = v.mp, ping_ms = v.pg, updated_at = now()
      FROM (VALUES ${vals}) AS v(id, cur, mx, mp, pg)
      WHERE s.id = v.id
    `);
    await db.execute(sql`
      INSERT INTO server_status_snapshots (server_id, players, status, ping_ms)
      SELECT v.id, v.cur, 'online', v.pg FROM (VALUES ${vals}) AS v(id, cur, mx, mp, pg)
    `);
  }
  if (dead.length) {
    const ids = sql.join(dead.map(id => sql`${id}::uuid`), sql`, `);
    await db.execute(sql`
      UPDATE servers SET status = 'offline', current_players = 0, updated_at = now()
      WHERE id IN (${ids})
    `);
  }
  try { await db.execute(sql`DELETE FROM server_status_snapshots WHERE timestamp < now() - interval '7 days'`); } catch {}
  return NextResponse.json({ ok: true, polled: rows.length, online: hits.length, offline: dead.length, skipped, pollMs, totalMs: Date.now() - started });
}