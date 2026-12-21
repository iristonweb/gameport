import { Pool } from "pg";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });
const raw = process.env.DIRECT_URL || process.env.DATABASE_URL || "";
if (!raw) { console.log("NO_DB_URL"); process.exit(1); }
const url = raw.split("?")[0];
const host = (raw.match(/@([^/?]+)/) || [,"?"])[1];
console.log("DB_HOST " + host);
const pool = new Pool({ connectionString: url, ssl: { rejectUnauthorized: false }, max: 1, connectionTimeoutMillis: 15000 });
const WANT = ["users","local_accounts","servers","games","projects","products","shop_products","shop_orders","orders","payments","payment_items","transactions","vote_history","server_votes","server_boosts","server_claims","server_api_keys","api_keys","giveaways","giveaway_entries","promo_codes","blog_posts","tickets","reviews","wipes","referrals","subscription_history","social_bonus_grants","admin_audit","audit_logs","server_moderation","server_status_snapshots","home_stats_cache","game_catalog_cache","server_catalog_cache","worker_runs","catalog_import_state"];
try {
  const t = await pool.query("select table_name from information_schema.tables where table_schema='public'");
  const have = new Set(t.rows.map(r => r.table_name));
  console.log("PRESENT " + WANT.filter(x => have.has(x)).join(","));
  console.log("MISSING " + WANT.filter(x => !have.has(x)).join(","));
  for (const tbl of ["servers","products","shop_products","shop_orders","payments"]) {
    if (!have.has(tbl)) { console.log("COLS " + tbl + " <absent>"); continue; }
    const c = await pool.query(
      "select column_name,data_type from information_schema.columns where table_schema='public' and table_name=$1 order by ordinal_position",
      [tbl]
    );
    console.log("COLS " + tbl + " " + c.rows.map(r => r.column_name + ":" + r.data_type).join(","));
    const n = await pool.query('select count(*)::int as n from "' + tbl + '"');
    console.log("ROWS " + tbl + " " + n.rows[0].n);
  }
} catch (e) {
  console.log("PROBE_ERROR " + (e && e.message ? e.message : String(e)));
} finally {
  await pool.end().catch(() => {});
}