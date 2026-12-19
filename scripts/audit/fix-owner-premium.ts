import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  const adminId = process.env.ADMIN_STEAM_ID;
  if (!adminId) { console.log("NO ADMIN_STEAM_ID"); await c.end(); return; }
  const r = await c.query(`SELECT id FROM users WHERE steam_id = $1 OR id = 'steam:' || $1 LIMIT 1`, [adminId]);
  if (!r.rows.length) { console.log("OWNER NOT FOUND"); await c.end(); return; }
  const id = r.rows[0].id;
  // Обновляем users: роль + premium_tier
  await c.query(`
    UPDATE users 
    SET role = 'owner', 
        is_pro = true, 
        premium_tier = 'enterprise', 
        pro_expires_at = '2099-12-31 23:59:59'::timestamp
    WHERE id = $1
  `, [id]);
  console.log("✅ Owner updated: role=owner, is_pro=true, premium_tier=enterprise");
  // Проверяем есть ли подписка
  const sub = await c.query(`SELECT id FROM subscriptions WHERE user_id = $1 LIMIT 1`, [id]);
  if (sub.rows.length === 0) {
    await c.query(`
      INSERT INTO subscriptions (user_id, tier, status, expires_at, features, created_at)
      VALUES ($1, 'enterprise', 'active', '2099-12-31 23:59:59'::timestamp, 
              '{"unlimited_servers":true,"unlimited_boosts":true,"priority_support":true,"custom_domain":true,"api_access":true}'::jsonb,
              now())
    `, [id]);
    console.log("✅ Subscription created: enterprise until 2099");
  } else {
    await c.query(`
      UPDATE subscriptions 
      SET tier = 'enterprise', status = 'active', expires_at = '2099-12-31 23:59:59',
          features = '{"unlimited_servers":true,"unlimited_boosts":true,"priority_support":true,"custom_domain":true,"api_access":true}'::jsonb,
          updated_at = now()
      WHERE user_id = $1
    `, [id]);
    console.log("✅ Subscription updated: enterprise until 2099");
  }
  // Аудит с NULL вместо 'system'
  const h = await c.query(`SELECT to_regclass('public.subscription_history') AS r`);
  if (h.rows[0]?.r) {
    await c.query(`
      INSERT INTO subscription_history (user_id, action, tier, duration, granted_by, reason)
      VALUES ($1, 'grant', 'enterprise', 'lifetime', NULL, 'owner max entitlement via migration')
    `, [id]);
    console.log("✅ Subscription history logged");
  }
  const after = await c.query(`SELECT role, is_pro, premium_tier, pro_expires_at FROM users WHERE id = $1`, [id]);
  console.log("FINAL_STATE:", JSON.stringify(after.rows[0], null, 2));
  await c.end();
}
main().catch(e => { console.error("ERR:", e.message); process.exit(1); });
