import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string): string {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const q = v.slice(i + 1);
  const parts = q.split("&").filter(p => p && !/^sslmode=/i.test(p));
  return parts.length ? b + "?" + parts.join("&") : b;
}
function mask(v: unknown): string { if (v == null) return "null"; const s = String(v); return s.length <= 8 ? "***" : s.slice(0,7) + "..." + s.slice(-4); }
async function main() {
  const url = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "").trim();
  const adminSteam = (process.env.ADMIN_STEAM_ID ?? "").trim();
  if (!url) { console.log("NO_DB_URL"); process.exit(1); }
  if (!adminSteam) { console.log("NO_ADMIN_STEAM_ID"); process.exit(1); }
  const c = new Client({ connectionString: norm(url), ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  await c.connect();
  const cols = await c.query(`SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='users'`);
  const names = new Set(cols.rows.map((r:{column_name:string})=>r.column_name));
  const steamCol = ["steam_id","steamid","steam_identifier"].find(n=>names.has(n));
  const roleCol = names.has("role") ? "role" : null;
  const idCol = names.has("id") ? "id" : null;
  if (!steamCol || !roleCol || !idCol) { console.log("USERS_SCHEMA_UNEXPECTED"); await c.end(); process.exit(2); }
  const variants = [adminSteam, "steam:" + adminSteam];
  const sel = await c.query(`SELECT ${idCol} AS id, ${steamCol} AS sid, ${roleCol} AS role FROM users WHERE ${steamCol} = ANY($1::text[]) LIMIT 1`, [variants]);
  const row = sel.rows[0] as { id: string; sid: string; role: string } | undefined;
  if (!row) { console.log("USER_NOT_FOUND steam=" + mask(adminSteam)); await c.end(); process.exit(3); }
  if (String(row.role).toLowerCase() !== "owner") {
    await c.query(`UPDATE users SET ${roleCol} = 'owner' WHERE ${idCol} = $1`, [row.id]);
    console.log("ROLE_SET_OWNER id=" + mask(row.id) + " was=" + String(row.role));
  } else {
    console.log("ROLE_ALREADY_OWNER id=" + mask(row.id));
  }
  await c.end();
}
main().catch((e: unknown) => { console.error("OWNER_PROMOTE_FAIL=" + String((e as Error).message).replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi,"$1***$2")); process.exitCode = 1; });