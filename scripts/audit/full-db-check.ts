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
  console.log("=== ПОЛНАЯ СТАТИСТИКА SUPABASE ===");
  const tables = [
    "users","accounts","sessions","games","servers","projects",
    "blog_posts","tickets","promo_codes","giveaways","giveaway_entries",
    "transactions","shop_orders","shop_products","vote_history",
    "social_bonus_grants","server_status_snapshots","server_votes",
    "server_boosts","server_claims","server_api_keys"
  ];
  for (const t of tables) {
    try {
      const r = await c.query(`SELECT to_regclass('public.${t}') AS r`);
      if (!r.rows[0]?.r) { console.log(`${t.padEnd(30)} ТАБЛИЦЫ НЕТ`); continue; }
      const n = await c.query(`SELECT COUNT(*)::int AS c FROM "${t}"`);
      console.log(`${t.padEnd(30)} ${n.rows[0].c}`);
    } catch (e: any) { console.log(`${t.padEnd(30)} ОШИБКА: ${e.message.slice(0,50)}`); }
  }
  console.log("\n=== ПРОВЕРКА ВЛАДЕЛЬЦА ===");
  const adminId = process.env.ADMIN_STEAM_ID;
  if (adminId) {
    const r = await c.query(`SELECT id, steam_id, name, email, role, is_pro, premium_tier, pro_expires_at, balance, credits, boosters FROM users WHERE steam_id = $1 OR id = 'steam:' || $1 LIMIT 1`, [adminId]);
    if (r.rows.length > 0) {
      const u = r.rows[0];
      console.log(`ID: ${u.id}`);
      console.log(`Steam: ${u.steam_id}`);
      console.log(`Name: ${u.name || "не указано"}`);
      console.log(`Email: ${u.email || "не указан"}`);
      console.log(`Role: ${u.role}`);
      console.log(`is_pro: ${u.is_pro}`);
      console.log(`premium_tier: ${u.premium_tier}`);
      console.log(`pro_expires_at: ${u.pro_expires_at}`);
      console.log(`Balance: ${u.balance}`);
      console.log(`Credits: ${u.credits}`);
      console.log(`Boosters: ${u.boosters}`);
    } else {
      console.log("Владелец не найден!");
    }
  }
  console.log("\n=== CACHE STATE ===");
  const stats = await c.query("SELECT * FROM home_stats_cache WHERE id=1");
  console.log("home_stats_cache:", JSON.stringify(stats.rows[0]));
  const gc = await c.query("SELECT COUNT(*) FROM game_catalog_cache");
  console.log("game_catalog_cache rows:", gc.rows[0].count);
  const sc = await c.query("SELECT COUNT(*) FROM server_catalog_cache");
  console.log("server_catalog_cache rows:", sc.rows[0].count);
  await c.end();
}
main().catch(e => { console.error("ERR:", e.message); process.exit(1); });
