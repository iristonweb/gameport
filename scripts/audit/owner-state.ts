import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string) { const i = v.indexOf("?"); if (i < 0) return v; const b = v.slice(0,i); const p = v.slice(i+1).split("&").filter(x => x && !/^sslmode=/i.test(x)); return p.length ? b+"?"+p.join("&") : b; }
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  const u = await c.query(`SELECT name, role, premium_tier, is_pro, premium_expires_at, bonus_votes, credits FROM users WHERE role='owner' LIMIT 1`);
  console.log("OWNER=" + JSON.stringify(u.rows[0]));
  try { const s = await c.query(`SELECT tier, status, expires_at FROM subscriptions WHERE user_id=(SELECT id FROM users WHERE role='owner' LIMIT 1)`); console.log("SUBSCRIPTION=" + JSON.stringify(s.rows[0] ?? null)); } catch {}
  const v = await c.query(`SELECT COUNT(*)::int n FROM server_votes`);
  console.log("SERVER_VOTES_TOTAL=" + v.rows[0].n);
  await c.end();
}
main().catch(e => { console.error("ERR:", e.message.slice(0,160)); process.exit(1); });
