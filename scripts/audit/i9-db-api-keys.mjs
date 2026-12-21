import { Pool } from "pg";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });
const raw = process.env.DIRECT_URL || process.env.DATABASE_URL || "";
if (!raw) { console.log("NO_DB_URL"); process.exit(1); }
const pool = new Pool({
  connectionString: raw.split("?")[0],
  ssl: { rejectUnauthorized: false },
  max: 1,
  connectionTimeoutMillis: 15000,
});
try {
  const t = await pool.query("select table_name from information_schema.tables where table_schema='public'");
  const have = new Set(t.rows.map(r => r.table_name));
  for (const tbl of ["server_api_keys", "api_keys", "payments", "shop_products", "shop_orders", "server_votes", "server_boosts", "server_claims"]) {
    if (!have.has(tbl)) {
      console.log("TABLE " + tbl + " <absent>");
      continue;
    }
    const c = await pool.query(
      "select column_name,data_type,is_nullable,column_default from information_schema.columns where table_schema='public' and table_name=$1 order by ordinal_position",
      [tbl]
    );
    const n = await pool.query('select count(*)::int as n from "' + tbl + '"');
    console.log("TABLE " + tbl + " rows=" + n.rows[0].n);
    for (const r of c.rows) {
      console.log("  " + r.column_name + " | " + r.data_type + " | nullable=" + r.is_nullable + " | default=" + (r.column_default ?? ""));
    }
  }
  const idx = await pool.query("select tablename,indexname,indexdef from pg_indexes where schemaname='public' and tablename in ('server_api_keys','api_keys','payments','shop_products','server_votes','server_boosts','server_claims') order by tablename,indexname");
  console.log("\nINDEXES");
  for (const r of idx.rows) console.log("  " + r.tablename + " :: " + r.indexname + " :: " + r.indexdef);
} catch (e) {
  console.log("DB_PROBE_ERROR " + (e && e.message ? e.message : String(e)));
} finally {
  await pool.end().catch(() => {});
}