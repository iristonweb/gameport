import fs from "node:fs";
import path from "node:path";
const root = process.cwd();
const envPath = path.join(root, ".env.local");
let url = process.env.DATABASE_URL;
if (!url && fs.existsSync(envPath)) {
  const txt = fs.readFileSync(envPath, "utf8");
  const m = txt.match(/^\s*DATABASE_URL\s*=\s*(.*)$/m);
  if (m) url = m[1].trim().replace(/^['"]|['"]$/g, "");
}
if (!url) {
  console.log("DB_URL_MISSING");
  process.exit(2);
}
const pgMod = await import("pg");
const Pool = pgMod.Pool || (pgMod.default && pgMod.default.Pool);
if (!Pool) {
  console.log("PG_IMPORT_FAILED");
  process.exit(3);
}
const pool = new Pool({
  connectionString: url,
  ssl: url.includes("sslmode=require") ? undefined : true,
});
const statements = [
  `CREATE TABLE IF NOT EXISTS achievements (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code text NOT NULL UNIQUE,
    name text NOT NULL,
    description text,
    category text NOT NULL,
    rarity text NOT NULL DEFAULT 'common',
    icon text,
    criteria text NOT NULL,
    reward_xp integer NOT NULL DEFAULT 0,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS user_achievements (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL,
    achievement_id uuid NOT NULL,
    unlocked_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS ua_user_idx ON user_achievements(user_id)`,
  `CREATE TABLE IF NOT EXISTS daily_challenges (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL,
    date text NOT NULL,
    type text NOT NULL,
    target integer NOT NULL,
    "current" integer NOT NULL DEFAULT 0,
    completed boolean NOT NULL DEFAULT false,
    reward_xp integer NOT NULL DEFAULT 0,
    reward_coins integer NOT NULL DEFAULT 0,
    completed_at timestamp
  )`,
  `CREATE INDEX IF NOT EXISTS dc_user_date_idx ON daily_challenges(user_id, date)`,
  `CREATE TABLE IF NOT EXISTS user_streaks (
    user_id uuid PRIMARY KEY,
    "current" integer NOT NULL DEFAULT 0,
    longest integer NOT NULL DEFAULT 0,
    last_date text,
    freezes integer NOT NULL DEFAULT 0,
    coins integer NOT NULL DEFAULT 0,
    xp integer NOT NULL DEFAULT 0
  )`,
];
try {
  for (const sql of statements) {
    await pool.query(sql);
  }
  const check = await pool.query(
    `SELECT table_name
     FROM information_schema.tables
     WHERE table_schema = 'public'
       AND table_name IN ('achievements','user_achievements','daily_challenges','user_streaks')
     ORDER BY table_name`
  );
  console.log("TABLES_PRESENT=" + check.rows.map((r) => r.table_name).join(","));
} catch (e) {
  console.log("DB_ENSURE_ERROR=" + (e && e.message ? e.message : String(e)));
  process.exit(4);
} finally {
  await pool.end();
}