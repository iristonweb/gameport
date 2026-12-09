import { Pool } from "pg";
import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL/DIRECT_URL not set"); process.exit(1); }
const EXPECT: Record<string, string[]> = {
  users: ["id","steam_id","name","image","balance","is_pro"],
  games: ["id","slug","name","genre","steam_app_id","cover_image","is_featured"],
  servers: ["id","game_id","address","port","query_port","status","current_players","max_players","map","game_mode","votes","ping_ms","activity_score","next_wipe_date"],
  server_status_snapshots: ["id","server_id","players","status","timestamp","ping_ms"],
  server_votes: ["id","server_id","user_id","ip_hash","voted_at","voted_day"],
  projects: ["id","slug","name","owner_id","is_verified"],
  products: ["id","server_id","name","price","rcon_command"],
  orders: ["id","user_id","product_id","status","amount"],
  giveaways: ["id","title","prize","start_date","end_date","status","participants"],
  giveaway_entries: ["id","giveaway_id","user_id"],
  promo_codes: ["id","code","discount","type","max_uses","current_uses"],
  blog_posts: ["id","slug","title","content","published"],
  tickets: ["id","user_id","subject","message","status","priority"],
  api_keys: ["id","user_id","key","name","permissions"],
  wipes: ["id","server_id","wipe_date","type"],
};
async function main() {
  const pool = new Pool({ connectionString: url, max: 2 });
  const { rows } = await pool.query(
    `SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public'`);
  const actual: Record<string, Set<string>> = {};
  for (const r of rows) (actual[r.table_name] ??= new Set()).add(r.column_name);
  let problems = 0;
  for (const [table, cols] of Object.entries(EXPECT)) {
    if (!actual[table]) { console.log(`MISSING TABLE: ${table}`); problems++; continue; }
    const miss = cols.filter((c) => !actual[table].has(c));
    if (miss.length) { console.log(`MISSING COLUMNS: ${table} -> ${miss.join(", ")}`); problems++; }
    else console.log(`OK: ${table}`);
  }
  const counts = await pool.query(`SELECT
    (SELECT count(*) FROM users) AS users,
    (SELECT count(*) FROM servers) AS servers,
    (SELECT count(*) FROM server_status_snapshots) AS snapshots`);
  console.log("COUNTS:", counts.rows[0]);
  await pool.end();
  console.log(problems === 0 ? "DB MATCHES CANONICAL SCHEMA" : `DB DRIFT: ${problems} problem(s) - run: pnpm db:push`);
  process.exit(problems === 0 ? 0 : 2);
}
main().catch((e) => { console.error(e); process.exit(1); });