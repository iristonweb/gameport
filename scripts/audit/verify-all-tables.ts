import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
async function main() {
  const url = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "").replace(/[?&]sslmode=[^&]*/g, "");
  const c = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const tables = ["users","accounts","sessions","games","servers","projects","blog_posts","tickets","promo_codes","giveaways","giveaway_entries","transactions","shop_orders","shop_products","vote_history","social_bonus_grants","server_status_snapshots"];
  for (const t of tables) {
    const r = await c.query(`SELECT to_regclass('public.${t}') AS r`);
    if (!r.rows[0]?.r) { console.log(t + "=MISSING_TABLE"); continue; }
    const n = await c.query(`SELECT COUNT(*)::int AS n FROM "${t}"`);
    console.log(t + "=" + n.rows[0].n);
  }
  await c.end();
}
main().catch(e => { console.error("VERIFY_FAIL=" + e.message.slice(0,160)); process.exit(1); });
