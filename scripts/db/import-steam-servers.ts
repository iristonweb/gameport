import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
import crypto from "node:crypto";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
function isPublicIp(ip: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!m) return false;
  const o = m.slice(1).map(Number);
  if (o.some(n => n > 255)) return false;
  const [a, b] = o;
  if (a === 0 || a === 10 || a === 127) return false;
  if (a === 192 && b === 168) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 169 && b === 254) return false;
  if (a >= 224) return false;
  return true;
}
async function cols(c: Client, t: string): Promise<Set<string>> {
  const r = await c.query(`SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`, [t]);
  return new Set(r.rows.map((x: any) => x.column_name));
}
function pick(s: Set<string>, names: string[]): string | null {
  for (const n of names) if (s.has(n)) return n;
  return null;
}
async function fetchList(key: string, appid: number, limit: number): Promise<any[]> {
  const url = `https://api.steampowered.com/IGameServersService/GetServerList/v1/?key=${key}&filter=\\appid\\${appid}&limit=${limit}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error("HTTP " + r.status);
  const j: any = await r.json();
  return j?.response?.servers ?? [];
}
const clean = (s: unknown, max: number) => String(s ?? "").replace(/[\u0000-\u001F]/g, " ").trim().slice(0, max);
async function main() {
  const key = (process.env.AUTH_STEAM_API_KEY ?? process.env.STEAM_API_KEY ?? "").trim();
  if (!key) { console.log("NO_STEAM_KEY"); return; }
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  const sc = await cols(c, "servers");
  const C = {
    id: pick(sc, ["id"]), game: pick(sc, ["game_id"]), addr: pick(sc, ["address", "host", "ip"]),
    port: pick(sc, ["port"]), qport: pick(sc, ["query_port"]), name: pick(sc, ["name"]),
    status: pick(sc, ["status"]), cur: pick(sc, ["current_players", "players"]),
    max: pick(sc, ["max_players"]), map: pick(sc, ["map"]), mode: pick(sc, ["game_mode", "mode"]),
    ded: pick(sc, ["is_dedicated", "dedicated"]), sid: pick(sc, ["steam_id", "steamid"]),
    created: pick(sc, ["created_at"]), updated: pick(sc, ["updated_at"]),
  };
  if (!C.game || !C.addr || !C.port || !C.name) { console.log("SCHEMA_UNSUPPORTED: " + [...sc].join(",")); await c.end(); return; }
  const games = (await c.query(`SELECT id, name, steam_app_id FROM games WHERE steam_app_id IS NOT NULL ORDER BY name`)).rows;
  const seen = new Set<string>((await c.query(`SELECT ${C.addr} AS a, ${C.port} AS p FROM servers`)).rows.map((r: any) => `${r.a}:${r.p}`));
  console.log(`GAMES=${games.length} EXISTING=${seen.size}`);
  const CAP_PER_GAME = 200, MAX_TOTAL = 6000;
  let total = 0;
  for (const g of games) {
    if (total >= MAX_TOTAL) break;
    let list: any[] = [];
    try { list = await fetchList(key, Number(g.steam_app_id), 5000); }
    catch (e: any) { console.log(`SKIP ${g.name}: ${e.message}`); continue; }
    list = list
      .filter((s: any) => s && s.addr && s.dedicated !== false)
      .sort((a: any, b: any) => (b.players ?? 0) - (a.players ?? 0))
      .slice(0, CAP_PER_GAME);
    const batch: any[] = [];
    for (const s of list) {
      const [ip, ps] = String(s.addr).split(":");
      const port = Number(s.gameport ?? ps);
      if (!isPublicIp(ip) || !Number.isInteger(port) || port < 1 || port > 65535) continue;
      const k = `${ip}:${port}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const nm = clean(s.name, 200);
      if (!nm) continue;
      batch.push({ ip, port, nm, players: Number(s.players ?? 0), maxp: Number(s.max_players ?? 0), map: clean(s.map, 100), mode: clean(s.gametype, 100), sid: String(s.steamid ?? "") });
    }
    if (!batch.length) { console.log(`  ${g.name}: +0 (всё уже в базе)`); continue; }
    for (let i = 0; i < batch.length; i += 250) {
      const chunk = batch.slice(i, i + 250);
      const keys: string[] = [];
      const add = (col: string | null) => { if (col && !keys.includes(col)) keys.push(col); };
      add(C.id); add(C.game); add(C.addr); add(C.port); add(C.qport); add(C.name);
      add(C.status); add(C.cur); add(C.max); add(C.map); add(C.mode); add(C.ded); add(C.sid); add(C.created); add(C.updated);
      const vals: unknown[] = [];
      const tuples = chunk.map((r) => {
        const row: Record<string, unknown> = {};
        if (C.id) row[C.id] = crypto.randomUUID();
        row[C.game!] = g.id; row[C.addr!] = r.ip; row[C.port!] = r.port;
        if (C.qport) row[C.qport] = r.port;
        row[C.name!] = r.nm;
        if (C.status) row[C.status] = r.players > 0 ? "online" : "offline";
        if (C.cur) row[C.cur] = r.players;
        if (C.max) row[C.max] = r.maxp;
        if (C.map) row[C.map] = r.map || null;
        if (C.mode) row[C.mode] = r.mode || null;
        if (C.ded) row[C.ded] = true;
        if (C.sid) row[C.sid] = r.sid || null;
        if (C.created) row[C.created] = new Date();
        if (C.updated) row[C.updated] = new Date();
        return "(" + keys.map((k) => "$" + (vals.push(row[k]))).join(",") + ")";
      });
      try {
        await c.query(`INSERT INTO servers (${keys.map(k => '"' + k + '"').join(",")}) VALUES ${tuples.join(",")} ON CONFLICT DO NOTHING`, vals);
        total += chunk.length;
      } catch (e: any) { console.log(`  CHUNK_ERR ${g.name}: ${e.message.slice(0, 120)}`); }
    }
    console.log(`  ${g.name}: +${batch.length}`);
    await new Promise(r => setTimeout(r, 300));
  }
  const agg = await c.query(`SELECT COUNT(*)::int AS servers, COUNT(*) FILTER (WHERE status='online')::int AS online FROM servers`);
  console.log(`IMPORTED=${total} TOTAL=${agg.rows[0].servers} ONLINE=${agg.rows[0].online}`);
  await c.end();
}
main().catch(e => { console.error("IMPORT_FAIL:", e.message.slice(0, 200)); process.exit(1); });
