import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import { Client } from "pg";
import type { ClientConfig } from "pg";
const url = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "").replace(/[?&]sslmode=[^&]*/g, "").replace(/\?$/, "");
const c = new Client({ connectionString: url, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 } as ClientConfig);
const NEED_INDEXES = [
  "servers_addr_idx","servers_game_idx","servers_status_idx","servers_vip_idx",
  "votes_user_srv_day_idx","votes_ip_srv_day_idx","votes_srv_ip_time_idx",
  "snapshots_srv_ts_idx","claims_user_srv_idx","games_slug_idx","projects_slug_idx",
  "shop_orders_user_idx","shop_orders_server_idx","transactions_user_idx",
  "vote_history_user_idx","social_bonus_grants_idempotency_key_idx",
];
async function main(): Promise<void> {
  await c.connect();
  const tabs = await c.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public'");
  const fk = await c.query("SELECT count(*)::int AS n FROM pg_constraint con JOIN pg_namespace n ON n.oid=con.connamespace WHERE n.nspname='public' AND con.contype='f'");
  const idx = await c.query("SELECT indexname::text AS n FROM pg_indexes WHERE schemaname='public'");
  const have = new Set(idx.rows.map((r: { n: string }) => r.n));
  const missing = NEED_INDEXES.filter((i) => !have.has(i));
  const badType = await c.query(
    "SELECT table_name::text AS t, data_type::text AS d FROM information_schema.columns " +
    "WHERE table_schema='public' AND column_name='user_id' AND table_name IN ('shop_orders','transactions','vote_history','social_bonus_grants')"
  );
  const g = await c.query("SELECT count(*)::int AS n FROM games");
  const s = await c.query("SELECT count(*)::int AS n FROM servers");
  console.log("TABLES=" + String(tabs.rows[0]?.n));
  console.log("FK_COUNT=" + String(fk.rows[0]?.n));
  console.log("INDEX_TOTAL=" + String(have.size));
  console.log("MISSING_INDEXES=" + (missing.join(",") || "none"));
  console.log("LEAF_USER_ID_TYPES=" + badType.rows.map((r: { t: string; d: string }) => r.t + ":" + r.d).join(","));
  console.log("games=" + String(g.rows[0]?.n) + " servers=" + String(s.rows[0]?.n));
  const ok = Number(tabs.rows[0]?.n) === 34 && missing.length === 0 &&
             badType.rows.every((r: { d: string }) => r.d === "text") && Number(g.rows[0]?.n) === 53;
  console.log("VERDICT=" + (ok ? "GREEN" : "RED"));
  await c.end();
  if (!ok) process.exitCode = 1;
}
main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : String(e)); process.exitCode = 1; });