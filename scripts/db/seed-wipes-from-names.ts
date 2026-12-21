import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
import crypto from "node:crypto";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
async function cols(c: Client, t: string): Promise<Set<string>> {
  const r = await c.query(`SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`, [t]);
  return new Set(r.rows.map((x: any) => x.column_name));
}
function pick(s: Set<string>, n: string[]): string | null { for (const x of n) if (s.has(x)) return x; return null; }
const RE = /(?:wipe|wiped|вайп|baйп|вaйп|вaйn)\s*[:\-]?\s*(\d{1,2})[.\/](\d{1,2})/i;
function parseWipe(name: string, now: Date): Date | null {
  const m = RE.exec(String(name || ""));
  if (!m) return null;
  const d = Number(m[1]), mo = Number(m[2]);
  if (!Number.isInteger(d) || !Number.isInteger(mo) || d < 1 || d > 31 || mo < 1 || mo > 12) return null;
  let y = now.getUTCFullYear();
  let dt = new Date(Date.UTC(y, mo - 1, d, 12, 0, 0));
  if (dt.getTime() - now.getTime() > 45 * 86400000) dt = new Date(Date.UTC(y - 1, mo - 1, d, 12, 0, 0));
  return Number.isNaN(dt.getTime()) ? null : dt;
}
function wipeType(name: string): string {
  const s = String(name).toLowerCase();
  if (/full\s*wipe|fullwipe|фулл/.test(s)) return "full";
  return "map";
}
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  const wc = await cols(c, "wipes");
  if (wc.size === 0) { console.log("WIPES_TABLE_MISSING"); await c.end(); return; }
  console.log("WIPES_COLS=" + [...wc].join(","));
  const cId = pick(wc, ["id"]);
  const cSrv = pick(wc, ["server_id"]);
  const cWhen = pick(wc, ["wipe_date", "wipe_at", "scheduled_at"]);
  const cType = pick(wc, ["type", "wipe_type"]);
  const cDesc = pick(wc, ["description", "note"]);
  if (!cSrv || !cWhen) { console.log("WIPES_SCHEMA_UNSUPPORTED"); await c.end(); return; }
  await c.query(`DELETE FROM wipes a USING wipes b WHERE a.id > b.id AND a.${cSrv}=b.${cSrv} AND a.${cWhen}=b.${cWhen}`);
  await c.query(`CREATE UNIQUE INDEX IF NOT EXISTS wipes_server_date_unique ON wipes (${cSrv}, ${cWhen})`);
  const now = new Date();
  const rows = (await c.query(`SELECT id, name FROM servers WHERE name ~* '(wipe|вайп|baйп|вaйп)'`)).rows;
  console.log("CANDIDATES=" + rows.length);
  let ins = 0, srvUpd = 0, skipped = 0;
  const samples: string[] = [];
  for (const r of rows) {
    const dt = parseWipe(r.name, now);
    if (!dt) { skipped++; continue; }
    const map: Record<string, unknown> = {};
    if (cId) map[cId] = crypto.randomUUID();
    map[cSrv] = r.id;
    map[cWhen] = dt;
    if (cType) map[cType] = wipeType(r.name);
    if (cDesc) map[cDesc] = "Дата из названия сервера: " + String(r.name).slice(0, 180);
    const ks = Object.keys(map);
    const res = await c.query(
      `INSERT INTO wipes (${ks.map(k => '"' + k + '"').join(",")}) VALUES (${ks.map((_, i) => "$" + (i + 1)).join(",")}) ON CONFLICT DO NOTHING`,
      ks.map(k => map[k])
    );
    if (res.rowCount && res.rowCount > 0) {
      ins++;
      if (samples.length < 5) samples.push(`${dt.toISOString().slice(0,10)} ${String(r.name).slice(0,60)}`);
      const u = await c.query(`UPDATE servers SET wipe_date=$2 WHERE id=$1 AND (wipe_date IS NULL OR wipe_date <> $2)`, [r.id, dt]);
      srvUpd += Number(u.rowCount ?? 0);
    }
  }
  console.log(`WIPES_INSERTED=${ins} SERVERS_UPDATED=${srvUpd} UNPARSEABLE=${skipped}`);
  console.log("SAMPLES=" + JSON.stringify(samples));
  const agg = await c.query(`
    SELECT COUNT(*)::int total,
      COUNT(*) FILTER (WHERE ${cWhen} >= now())::int upcoming,
      COUNT(*) FILTER (WHERE ${cWhen} < now())::int past
    FROM wipes
  `);
  console.log("WIPES_AGG=" + JSON.stringify(agg.rows[0]));
  const cov = await c.query(`SELECT COUNT(wipe_date)::int with_wipe FROM servers`);
  console.log("SERVERS_WITH_WIPE_DATE=" + cov.rows[0].with_wipe);
  await c.end();
}
main().catch(e => { console.error("WIPE_SEED_FAIL:", e.message.slice(0, 240)); process.exit(1); });
