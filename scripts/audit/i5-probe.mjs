import { Pool } from "pg";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });
const raw = process.env.DIRECT_URL || process.env.DATABASE_URL || "";
if (!raw) { console.log("NO_DB_URL"); process.exit(1); }
const pool = new Pool({ connectionString: raw.split("?")[0], ssl: { rejectUnauthorized: false }, max: 1, connectionTimeoutMillis: 15000 });
try {
  const a = await pool.query("select min(price_rub)::int mn, max(price_rub)::int mx, round(avg(price_rub))::int av, min(price_credits)::int cmn, max(price_credits)::int cmx from shop_products");
  console.log("PRICE_RANGE " + JSON.stringify(a.rows[0]));
  const s = await pool.query("select name, category, price_credits, price_rub from shop_products order by price_rub desc nulls last limit 6");
  console.log("PRICE_SAMPLES");
  for (const r of s.rows) console.log("  " + r.price_rub + " rub_units | " + r.price_credits + " cr | " + r.category + " | " + r.name);
  const b = await pool.query("select count(*)::int n, count(*) filter (where activity_score > 100)::int over100, coalesce(max(activity_score),0)::int mx from servers");
  console.log("RATING_BEFORE " + JSON.stringify(b.rows[0]));
  const c = await pool.query("select count(*)::int snaps, count(distinct server_id)::int servers_with_history from server_status_snapshots where timestamp > now() - interval '7 days'");
  console.log("UPTIME_DATA " + JSON.stringify(c.rows[0]));
} catch (e) {
  console.log("PROBE_ERROR " + (e && e.message ? e.message : String(e)));
} finally { await pool.end().catch(() => {}); }