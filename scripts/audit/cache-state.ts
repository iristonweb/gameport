import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import { Client } from "pg";
function normalizeUrl(v: string): string {
  const i = v.indexOf("?");
  if (i < 0) return v;
  const b = v.slice(0, i);
  const q = v.slice(i + 1);
  const parts = q.split("&").filter((p) => p && !/^sslmode=/i.test(p));
  return parts.length ? b + "?" + parts.join("&") : b;
}
async function main() {
  const url = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "").trim();
  if (!url) { console.log("NO_URL"); process.exit(1); }
  const c = new Client({ connectionString: normalizeUrl(url), ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  await c.connect();
  const stats = await c.query("SELECT total_servers, total_players, active_servers, updated_at FROM home_stats_cache WHERE id=1");
  console.log("HOME_STATS=" + JSON.stringify(stats.rows[0] ?? null));
  const gc = await c.query("SELECT COUNT(*)::int AS n FROM game_catalog_cache");
  console.log("GAME_CACHE_ROWS=" + String(gc.rows[0]?.n ?? 0));
  const sc = await c.query("SELECT COUNT(*)::int AS n FROM server_catalog_cache");
  console.log("SERVER_CACHE_ROWS=" + String(sc.rows[0]?.n ?? 0));
  for (const t of ["users", "games", "servers"]) {
    const r = await c.query(`SELECT COUNT(*)::int AS n FROM ${t}`);
    console.log(t + "=" + String(r.rows[0]?.n ?? 0));
  }
  await c.end();
}
main().catch((e: unknown) => { console.error("CACHE_STATE_FAIL=" + String((e as Error).message).slice(0, 160)); process.exitCode = 1; });