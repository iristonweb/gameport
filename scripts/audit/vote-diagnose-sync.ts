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
  console.log("=== ОСТАТОЧНЫЕ ГОЛОСА ===");
  const rows = (await c.query(`SELECT * FROM server_votes ORDER BY 1 LIMIT 10`)).rows;
  console.log("SERVER_VOTES_ROWS=" + JSON.stringify(rows));
  const vhCols = (await c.query(`SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='vote_history' ORDER BY ordinal_position`)).rows.map((r:any)=>r.column_name);
  console.log("VOTE_HISTORY_COLS=" + JSON.stringify(vhCols));
  console.log("VOTE_HISTORY_COUNT=" + (await c.query(`SELECT COUNT(*)::int n FROM vote_history`)).rows[0].n);
  const premium: any = await import("../../src/lib/premium");
  const TIERS: Record<string, any> = premium.TIERS ?? {};
  console.log("\n=== РАСХОЖДЕНИЕ tier / bonus_votes ===");
  const us = (await c.query(`SELECT id, name, premium_tier, bonus_votes, credits FROM users ORDER BY created_at`)).rows;
  for (const u of us) {
    const want = Number(TIERS[String(u.premium_tier)]?.bonusVotes ?? 0);
    console.log(`  ${u.name ?? u.id} tier=${u.premium_tier} bonus_votes=${u.bonus_votes} expected=${want} credits=${u.credits}`);
  }
  let synced = 0;
  for (const u of us) {
    const want = Number(TIERS[String(u.premium_tier)]?.bonusVotes ?? 0);
    if (Number(u.bonus_votes ?? 0) !== want) {
      await c.query(`UPDATE users SET bonus_votes=$2 WHERE id=$1`, [u.id, want]);
      synced++;
    }
  }
  console.log("BONUS_SYNCED=" + synced);
  const budgetMod: any = await import("../../src/lib/vote-budget");
  const owner = us.find((u:any) => u.premium_tier === "max") ?? us[0];
  console.log("BONUS_BUDGET_AFTER_SYNC=" + (await budgetMod.getEffectiveBonusVotes(owner.id)));
  console.log("\n=== УБОРКА ТЕСТОВЫХ ХВОСТОВ ===");
  const del = await c.query(`DELETE FROM server_votes`);
  console.log("DELETED_TEST_VOTES=" + del.rowCount);
  try { const d2 = await c.query(`DELETE FROM vote_history`); console.log("DELETED_TEST_HISTORY=" + d2.rowCount); } catch {}
  await c.query(`UPDATE servers SET votes=0 WHERE COALESCE(votes,0) <> 0`);
  await c.query(`UPDATE users SET credits=0, votes_today=0, vote_streak=0, last_vote_at=NULL WHERE role='owner'`);
  const after = (await c.query(`SELECT premium_tier, bonus_votes, credits, votes_today FROM users WHERE role='owner' LIMIT 1`)).rows[0];
  console.log("OWNER_AFTER=" + JSON.stringify(after));
  console.log("SERVER_VOTES_TOTAL=" + (await c.query(`SELECT COUNT(*)::int n FROM server_votes`)).rows[0].n);
  console.log("SERVERS_WITH_VOTES=" + (await c.query(`SELECT COUNT(*)::int n FROM servers WHERE COALESCE(votes,0) > 0`)).rows[0].n);
  console.log("BONUS_BUDGET_FINAL=" + (await budgetMod.getEffectiveBonusVotes(owner.id)));
  await c.end();
}
main().catch(e => { console.error("DIAG_FAIL:", e.message.slice(0, 220)); process.exit(1); });
