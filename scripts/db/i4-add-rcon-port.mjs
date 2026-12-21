import { Pool } from "pg";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });
const raw = process.env.DIRECT_URL || process.env.DATABASE_URL || "";
if (!raw) { console.log("NO_DB_URL"); process.exit(1); }
const pool = new Pool({ connectionString: raw.split("?")[0], ssl: { rejectUnauthorized: false }, max: 1, connectionTimeoutMillis: 15000 });
try {
  await pool.query("ALTER TABLE servers ADD COLUMN IF NOT EXISTS rcon_port integer");
  const c = await pool.query("select column_name from information_schema.columns where table_schema='public' and table_name='servers' and column_name in ('rcon_port','players_suspect') order by column_name");
  console.log("SERVERS_COLS " + c.rows.map(r => r.column_name).join(","));
  const p = await pool.query("select count(*)::int n, count(price_rub)::int with_rub, coalesce(sum(case when coalesce(price_rub,0)>0 then 1 else 0 end),0)::int fiat from shop_products");
  console.log("SHOP_PRODUCTS " + JSON.stringify(p.rows[0]));
} catch (e) {
  console.log("DB_ERROR " + (e && e.message ? e.message : String(e)));
  process.exitCode = 1;
} finally { await pool.end().catch(() => {}); }