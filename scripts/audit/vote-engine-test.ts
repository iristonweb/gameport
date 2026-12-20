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
  const startedAt = new Date();
  const owner = (await c.query(`SELECT id, credits, balance, votes_today, vote_streak, last_vote_at, bonus_votes FROM users WHERE role='owner' ORDER BY created_at LIMIT 1`)).rows[0];
  if (!owner) { console.log("NO_OWNER"); await c.end(); return; }
  const srv = (await c.query(`
    SELECT id, votes FROM servers
    WHERE status='online' AND NOT COALESCE(players_suspect,false)
    ORDER BY current_players DESC LIMIT 1
  `)).rows[0];
  if (!srv) { console.log("NO_SERVER"); await c.end(); return; }
  console.log("VOTE_TARGET=" + srv.id + " votes_before=" + srv.votes);
  let exec: any = null, budgetFn: any = null, ownFn: any = null;
  try {
    exec = (await import("../../src/lib/vote-engine")).executeVote;
    budgetFn = (await import("../../src/lib/vote-budget")).getEffectiveBonusVotes;
    ownFn = (await import("../../src/lib/claims")).isOwnerOfServer;
    console.log("VOTE_LIBS_IMPORT=ok");
  } catch (e: any) {
    console.log("VOTE_LIBS_IMPORT=fail (" + e.message.slice(0, 100) + ")");
    await c.end(); return;
  }
  const isOwn = await ownFn(owner.id, srv.id);
  console.log("TARGET_IS_OWN=" + isOwn);
  const budget = await budgetFn(owner.id);
  console.log("BONUS_BUDGET=" + budget);
  const day = new Date().toISOString().slice(0, 10);
  await c.query(`DELETE FROM server_votes WHERE user_id=$1 AND server_id=$2 AND voted_day=$3`, [owner.id, srv.id, day]);
  let result: any = null;
  try {
    result = await exec(owner.id, srv.id, "manual");
    console.log("EXECUTE_VOTE_OK=" + Boolean(result?.ok));
    console.log("CREDITS_EARNED=" + (result?.creditsEarned ?? 0));
  } catch (e: any) {
    console.log("EXECUTE_VOTE_ERR=" + e.message.slice(0, 140));
  }
  const sv = (await c.query(`SELECT COUNT(*)::int AS n FROM server_votes WHERE user_id=$1 AND server_id=$2 AND voted_day=$3`, [owner.id, srv.id, day])).rows[0].n;
  const afterVotes = (await c.query(`SELECT votes FROM servers WHERE id=$1`, [srv.id])).rows[0].votes;
  console.log("SERVER_VOTES_ROW=" + sv + " votes_after=" + afterVotes);
  // ---- restore ----
  await c.query(`DELETE FROM server_votes WHERE user_id=$1 AND server_id=$2 AND voted_day=$3`, [owner.id, srv.id, day]);
  try { await c.query(`DELETE FROM vote_history WHERE user_id=$1 AND created_at >= $2`, [owner.id, startedAt]); } catch {}
  await c.query(`UPDATE servers SET votes=$2 WHERE id=$1`, [srv.id, srv.votes]);
  await c.query(
    `UPDATE users SET credits=$2, balance=$3, votes_today=$4, vote_streak=$5, last_vote_at=$6, bonus_votes=$7 WHERE id=$1`,
    [owner.id, owner.credits, owner.balance, owner.votes_today, owner.vote_streak, owner.last_vote_at, owner.bonus_votes]
  );
  const restored = (await c.query(`SELECT credits, balance, votes_today FROM users WHERE id=$1`, [owner.id])).rows[0];
  const leftRows = (await c.query(`SELECT COUNT(*)::int AS n FROM server_votes WHERE user_id=$1 AND voted_day=$2`, [owner.id, day])).rows[0].n;
  console.log("RESTORED_credits_match=" + (restored.credits === owner.credits) + " RESTORED_balance_match=" + (restored.balance === owner.balance));
  console.log("CLEANUP_votes_left=" + leftRows);
  const pass = Boolean(result?.ok) && sv >= 1 && leftRows === 0 && restored.credits === owner.credits;
  console.log("VOTE_ENGINE_PASS=" + pass);
  await c.end();
}
main().catch(e => { console.error("VOTE_TEST_FAIL:", e.message.slice(0, 200)); process.exit(1); });
