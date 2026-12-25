import fs from "node:fs";
import path from "node:path";
const envPath = path.join(process.cwd(), ".env.local");
let url = process.env.DATABASE_URL;
if (!url && fs.existsSync(envPath)) {
  const m = fs.readFileSync(envPath, "utf8").match(/^\s*DATABASE_URL\s*=\s*(.*)$/m);
  if (m) url = m[1].trim().replace(/^['"]|['"]$/g, "");
}
if (!url) { console.log("DB_URL_MISSING"); process.exit(2); }
const pg = await import("pg");
const Pool = pg.Pool || (pg.default && pg.default.Pool);
if (!Pool) { console.log("PG_IMPORT_FAILED"); process.exit(3); }
const pool = new Pool({ connectionString: url, ssl: { rejectUnauthorized: false } });
const core = [
  `CREATE TABLE IF NOT EXISTS achievements (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, name text NOT NULL, description text, category text NOT NULL, rarity text NOT NULL DEFAULT 'common', icon text, criteria text NOT NULL, reward_xp integer NOT NULL DEFAULT 0, created_at timestamp NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS user_achievements (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, achievement_id uuid NOT NULL, unlocked_at timestamp NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS ua_user_idx ON user_achievements(user_id)`,
  `CREATE TABLE IF NOT EXISTS daily_challenges (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, date text NOT NULL, type text NOT NULL, target integer NOT NULL, "current" integer NOT NULL DEFAULT 0, completed boolean NOT NULL DEFAULT false, reward_xp integer NOT NULL DEFAULT 0, reward_coins integer NOT NULL DEFAULT 0, completed_at timestamp)`,
  `CREATE INDEX IF NOT EXISTS dc_user_date_idx ON daily_challenges(user_id, date)`,
  `CREATE TABLE IF NOT EXISTS user_streaks (user_id uuid PRIMARY KEY, "current" integer NOT NULL DEFAULT 0, longest integer NOT NULL DEFAULT 0, last_date text, freezes integer NOT NULL DEFAULT 0, coins integer NOT NULL DEFAULT 0, xp integer NOT NULL DEFAULT 0)`
];
const optional = [
  `DELETE FROM daily_challenges a USING daily_challenges b WHERE a.ctid < b.ctid AND a.user_id = b.user_id AND a.date = b.date AND a.type = b.type`,
  `CREATE UNIQUE INDEX IF NOT EXISTS dc_user_date_type_uidx ON daily_challenges(user_id, date, type)`,
  `CREATE INDEX IF NOT EXISTS dc_user_type_idx ON daily_challenges(user_id, type)`,
  `DELETE FROM user_achievements a USING user_achievements b WHERE a.ctid < b.ctid AND a.user_id = b.user_id AND a.achievement_id = b.achievement_id`,
  `CREATE UNIQUE INDEX IF NOT EXISTS ua_user_ach_uidx ON user_achievements(user_id, achievement_id)`
];
try {
  for (const s of core) await pool.query(s);
} catch (e) {
  console.log("DB_CORE_ERROR=" + (e && e.message ? e.message : String(e)));
  await pool.end();
  process.exit(4);
}
try {
  for (const s of optional) await pool.query(s);
  console.log("DB_OPTIONAL_INDEXES_OK");
} catch (e) {
  console.log("DB_OPTIONAL_INDEXES_WARNING=" + (e && e.message ? e.message : String(e)));
}
try {
  const c = await pool.query(
    `SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('achievements','user_achievements','daily_challenges','user_streaks') ORDER BY table_name`
  );
  console.log("TABLES_PRESENT=" + c.rows.map(r => r.table_name).join(","));
} finally {
  await pool.end();
}