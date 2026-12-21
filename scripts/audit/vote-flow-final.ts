import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
import crypto from "node:crypto";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  const { getEffectiveBonusVotes } = await import("../../src/lib/vote-budget");
  const { executeVote, canVote } = await import("../../src/lib/vote-engine");
  const { isOwnerOfServer } = await import("../../src/lib/claims");
  const owner = (await c.query(`SELECT id, credits, balance, votes_today, vote_streak, last_vote_at, bonus_votes, premium_tier FROM users WHERE role='owner' LIMIT 1`)).rows[0];
  console.log("OWNER_TIER=" + owner.premium_tier + " bonus_votes=" + owner.bonus_votes);
  const budget = await getEffectiveBonusVotes(owner.id);
  console.log("EFFECTIVE_BONUS=" + budget + " ROUTE_BUDGET=" + (1 + budget));
  const cand = (await c.query(`SELECT id, votes FROM servers WHERE status='online' AND NOT COALESCE(players_suspect,false) ORDER BY current_players DESC LIMIT 15`)).rows;
  let target: any = null;
  for (const s of cand) {
    if (await isOwnerOfServer(owner.id, s.id)) continue;
    const chk = await canVote(owner.id, s.id);
    if (chk.allowed) { target = s; break; }
  }
  if (!target) { console.log("NO_FRESH_TARGET"); await c.end(); return; }
  const before = Number(target.votes ?? 0);
  console.log("TARGET=" + target.id + " votes_before=" + before);
  const day = new Date().toISOString().slice(0, 10);
  const ins = await c.query(
    `INSERT INTO server_votes (id, server_id, user_id, ip_hash, voted_day) VALUES ($1,$2,$3,$4,$5)`,
    [crypto.randomUUID(), target.id, owner.id, crypto.createHash("sha256").update("203.0.113.99").digest("hex"), day]
  );
  await c.query(`UPDATE servers SET votes = COALESCE(votes,0)+1 WHERE id=$1`, [target.id]);
  const res = await executeVote(owner.id, target.id, "manual");
  console.log("REWARD_OK=" + res.ok + " CREDITS=" + res.creditsEarned + " MULT=" + res.multiplier + " ERR=" + (res.error ?? "none"));
  const vh = (await c.query(`SELECT COUNT(*)::int n FROM vote_history WHERE user_id=$1 AND server_id=$2`, [owner.id, target.id])).rows[0].n;
  const sv = (await c.query(`SELECT COUNT(*)::int n FROM server_votes WHERE user_id=$1 AND server_id=$2`, [owner.id, target.id])).rows[0].n;
  const after = Number((await c.query(`SELECT votes FROM servers WHERE id=$1`, [target.id])).rows[0].votes ?? 0);
  console.log("VOTE_HISTORY_ROW=" + vh + " SERVER_VOTES_ROW=" + sv + " VOTES_INCREMENTED=" + (after === before + 1));
  const chk2 = await canVote(owner.id, target.id);
  console.log("COOLDOWN_ENFORCED=" + (chk2.allowed === false && chk2.reason === "COOLDOWN"));
  // restore
  await c.query(`DELETE FROM vote_history WHERE user_id=$1 AND server_id=$2`, [owner.id, target.id]);
  await c.query(`DELETE FROM server_votes WHERE user_id=$1 AND server_id=$2`, [owner.id, target.id]);
  await c.query(`UPDATE servers SET votes=$2 WHERE id=$1`, [target.id, before]);
  await c.query(`UPDATE users SET credits=$2, balance=$3, votes_today=$4, vote_streak=$5, last_vote_at=$6 WHERE id=$1`,
    [owner.id, owner.credits, owner.balance, owner.votes_today, owner.vote_streak, owner.last_vote_at]);
  const r = (await c.query(`SELECT credits, balance FROM users WHERE id=$1`, [owner.id])).rows[0];
  const totals = (await c.query(`SELECT (SELECT COUNT(*) FROM server_votes)::int sv, (SELECT COUNT(*) FROM vote_history)::int vh, (SELECT COUNT(*) FROM servers WHERE COALESCE(votes,0)>0)::int srv`)).rows[0];
  console.log("RESTORED=" + (r.credits === owner.credits && r.balance === owner.balance) + " CLEANUP=" + JSON.stringify(totals));
  console.log("VOTE_FULL_FLOW_PASS=" + (res.ok && res.creditsEarned > 0 && vh === 1 && sv === 1 && after === before + 1 && totals.sv === 0 && totals.vh === 0));
  await c.end();
}
main().catch(e => { console.error("TEST_FAIL:", e.message.slice(0, 220)); process.exit(1); });
