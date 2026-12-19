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
  console.log("=== USERS ===");
  const users = await c.query("SELECT id, name, role, is_pro, premium_tier, pro_expires_at FROM users");
  console.log(`Total users: ${users.rows.length}`);
  users.rows.forEach(u => console.log(`  ${u.name || u.id.slice(0,8)} | role=${u.role} | pro=${u.is_pro} | tier=${u.premium_tier}`));
  console.log("\n=== SUBSCRIPTION_HISTORY ===");
  const hist = await c.query("SELECT * FROM subscription_history ORDER BY created_at DESC LIMIT 5");
  hist.rows.forEach(h => console.log(`  ${h.user_id?.slice(0,8)} | ${h.action} | ${h.tier} | ${h.created_at}`));
  await c.end();
}
main().catch(e => console.error("ERR:", e.message));
