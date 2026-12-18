import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  const adminId = process.env.ADMIN_STEAM_ID;
  if (!adminId) { console.log("NO ADMIN_STEAM_ID"); await c.end(); return; }
  const r = await c.query(`SELECT id FROM users WHERE steam_id = $1 OR id = 'steam:' || $1 LIMIT 1`, [adminId]);
  if (!r.rows.length) { console.log("OWNER NOT FOUND"); await c.end(); return; }
  const id = r.rows[0].id;
  await c.query(`UPDATE users SET role = 'owner', is_pro = true, premium_tier = 'enterprise', pro_expires_at = '2099-12-31 23:59:59'::timestamp WHERE id = $1`, [id]);
  const h = await c.query(`SELECT to_regclass('public.subscription_history') AS r`);
  if (h.rows[0]?.r) {
    await c.query(`INSERT INTO subscription_history (user_id, action, tier, duration, granted_by, reason) VALUES ($1, 'grant', 'enterprise', 'lifetime', 'system', 'owner max entitlement')`, [id]);
  }
  const after = await c.query(`SELECT role, is_pro, premium_tier, pro_expires_at FROM users WHERE id = $1`, [id]);
  console.log("OWNER_PREMIUM=" + JSON.stringify(after.rows[0]));
  await c.end();
}
main().catch(e => { console.error("ERR:", e.message); process.exit(1); });

