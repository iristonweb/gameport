import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import https from "node:https";
import { Client } from "pg";
function norm(v: string): string {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const q = v.slice(i + 1);
  const parts = q.split("&").filter(p => p && !/^sslmode=/i.test(p));
  return parts.length ? b + "?" + parts.join("&") : b;
}
function mask(v: unknown): string { if (v == null) return "null"; const s = String(v); return s.length <= 8 ? "***" : s.slice(0,7) + "..." + s.slice(-4); }
function getJson(url: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const req = https.get(url, (res) => {
      const st = res.statusCode ?? 0;
      if (st < 200 || st >= 300) { reject(new Error("HTTP_" + String(st))); return; }
      let d = ""; res.setEncoding("utf8");
      res.on("data", (x) => { d += String(x); });
      res.on("end", () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
      res.on("error", reject);
    });
    req.setTimeout(15000, () => req.destroy(new Error("STEAM_TIMEOUT")));
    req.on("error", reject);
  });
}
async function main() {
  const url = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "").trim();
  const key = (process.env.AUTH_STEAM_API_KEY ?? "").trim();
  const adminSteam = (process.env.ADMIN_STEAM_ID ?? "").trim();
  if (!url) { console.log("NO_DB_URL"); process.exit(1); }
  if (!key) { console.log("NO_STEAM_KEY"); process.exit(1); }
  if (!adminSteam) { console.log("NO_ADMIN_STEAM_ID"); process.exit(1); }
  const api = "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=" + encodeURIComponent(key) + "&steamids=" + encodeURIComponent(adminSteam);
  let data: any;
  try { data = await getJson(api); } catch (e) { console.log("STEAM_SUMMARY_FAIL=" + String((e as Error).message)); process.exit(2); }
  const p = data?.response?.players?.[0];
  if (!p) { console.log("STEAM_PLAYER_NOT_FOUND"); process.exit(3); }
  const name = String(p.personaname ?? "").slice(0, 120);
  const avatar = String(p.avatarfull ?? p.avatarmedium ?? "").slice(0, 400);
  const steamid = String(p.steamid ?? adminSteam);
  console.log("STEAM_NAME_LEN=" + String(name.length) + " AVATAR_PRESENT=" + String(Boolean(avatar)) + " STEAMID=" + mask(steamid));
  const c = new Client({ connectionString: norm(url), ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  await c.connect();
  const cols = await c.query(`SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='users'`);
  const names = new Set(cols.rows.map((r:{column_name:string})=>r.column_name));
  const steamCol = ["steam_id","steamid","steam_identifier"].find(n=>names.has(n));
  const idCol = names.has("id") ? "id" : null;
  const nameCol = names.has("name") ? "name" : null;
  const imgCol = ["image","avatar","custom_image","avatar_url"].find(n=>names.has(n));
  if (!steamCol || !idCol) { console.log("USERS_SCHEMA_UNEXPECTED"); await c.end(); process.exit(4); }
  const variants = [steamid, "steam:" + steamid, adminSteam, "steam:" + adminSteam];
  const upd: string[] = [];
  const vals: unknown[] = [];
  if (nameCol && name) { upd.push(nameCol + " = $" + String(vals.length + 1)); vals.push(name); }
  if (imgCol && avatar) { upd.push(imgCol + " = $" + String(vals.length + 1)); vals.push(avatar); }
  if (upd.length === 0) { console.log("NOTHING_TO_SYNC nameCol=" + String(nameCol) + " imgCol=" + String(imgCol)); await c.end(); process.exit(0); }
  vals.push(variants);
  const res = await c.query(`UPDATE users SET ${upd.join(", ")} WHERE ${steamCol} = ANY($${String(vals.length)}::text[]) RETURNING ${idCol} AS id`, vals);
  console.log("PROFILE_SYNCED rows=" + String(res.rowCount ?? 0) + " id=" + mask(res.rows[0]?.id));
  await c.end();
}
main().catch((e: unknown) => { console.error("SYNC_PROFILE_FAIL=" + String((e as Error).message).replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi,"$1***$2")); process.exitCode = 1; });