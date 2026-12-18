import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
async function main() {
  const url = norm(process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "");
  const c = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await c.connect();
  console.log("\n=== СТАТИСТИКА БД ===");
  const tables = ["games","servers","users","subscriptions","shop_products","shop_orders","blog_posts","tickets","giveaways","promocodes","vote_history"];
  for (const t of tables) {
    try {
      const r = await c.query(`SELECT to_regclass('public.${t}') AS r`);
      if (!r.rows[0]?.r) { console.log(`${t}: ТАБЛИЦЫ НЕТ`); continue; }
      const n = await c.query(`SELECT COUNT(*)::int AS c FROM "${t}"`);
      console.log(`${t}: ${n.rows[0].c}`);
    } catch (e: any) { console.log(`${t}: ОШИБКА ${e.message.slice(0,60)}`); }
  }
  console.log("\n=== ПРОВЕРКА ВЛАДЕЛЬЦА ===");
  const adminId = process.env.ADMIN_STEAM_ID;
  if (!adminId) { console.log("❌ ADMIN_STEAM_ID не задан"); await c.end(); return; }
  const owner = await c.query(`SELECT * FROM users WHERE steam_id = $1 OR id = 'steam:' || $1 LIMIT 1`, [adminId]);
  if (owner.rows.length === 0) { console.log(`❌ Владелец ${adminId} не найден`); await c.end(); return; }
  const o = owner.rows[0];
  console.log(`✅ Владелец: ${o.name || o.steam_name || o.id}`);
  console.log(`   Роль: ${o.role}`);
  console.log(`   Email: ${o.email || "не указан"}`);
  console.log(`   is_pro: ${o.is_pro}`);
  console.log(`   premium_tier: ${o.premium_tier}`);
  // === 2. Выдаём MAX подписку ===
  console.log("\n=== ВЫДАЧА MAX ПОДПИСКИ ===");
  const sub = await c.query(`SELECT * FROM subscriptions WHERE user_id = $1 LIMIT 1`, [o.id]);
  if (sub.rows.length === 0) {
    await c.query(`
      INSERT INTO subscriptions (user_id, tier, status, expires_at, features)
      VALUES ($1, 'enterprise', 'active', '2099-12-31 23:59:59'::timestamp, '{"unlimited_servers":true,"unlimited_boosts":true,"priority_support":true,"custom_domain":true,"api_access":true}'::jsonb)
    `, [o.id]);
    console.log("✅ Создана MAX подписка (enterprise до 2099 года)");
  } else {
    await c.query(`
      UPDATE subscriptions SET tier = 'enterprise', status = 'active', expires_at = '2099-12-31 23:59:59',
      features = '{"unlimited_servers":true,"unlimited_boosts":true,"priority_support":true,"custom_domain":true,"api_access":true}'::jsonb
      WHERE user_id = $1
    `, [o.id]);
    console.log("✅ Обновлена подписка до MAX (enterprise до 2099 года)");
  }
  // Обновляем роль и is_pro в users
  await c.query(`UPDATE users SET role = 'owner', is_pro = true, premium_tier = 'enterprise' WHERE id = $1`, [o.id]);
  console.log("✅ Роль установлена как owner, is_pro = true, premium_tier = enterprise");
  await c.end();
}
main().catch(e => { console.error("ОШИБКА:", e.message); process.exit(1); });
