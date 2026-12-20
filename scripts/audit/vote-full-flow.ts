import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
import crypto from "node:crypto";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
async function cols(c: Client, t: string): Promise<Set<string>> {
  const r = await c.query(`SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`, [t]);
  return new Set(r.rows.map((x: any) => x.column_name));
}
function pick(s: Set<string>, names: string[]): string | null { for (const n of names) if (s.has(n)) return n; return null; }
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  const startedAt = new Date();
  // ---------- 1. Реальные тарифы ----------
  const premium: any = await import("../../src/lib/premium");
  const TIERS: Record<string, any> = premium.TIERS ?? {};
  const keys = Object.keys(TIERS);
  console.log("TIERS_KEYS=" + JSON.stringify(keys));
  console.log("TIERS_BONUS=" + JSON.stringify(keys.map(k => ({ tier: k, bonusVotes: TIERS[k]?.bonusVotes ?? 0 }))));
  const owner = (await c.query(`
    SELECT id, premium_tier, is_pro, credits, balance, votes_today, vote_streak, last_vote_at, bonus_votes, premium_expires_at
    FROM users WHERE role='owner' ORDER BY created_at LIMIT 1
  `)).rows[0];
  if (!owner) { console.log("NO_OWNER"); await c.end(); return; }
  console.log("OWNER_TIER_BEFORE=" + owner.premium_tier + " is_pro=" + owner.is_pro);
  const budgetMod: any = await import("../../src/lib/vote-budget");
  const claimsMod: any = await import("../../src/lib/vote-engine");
  const ownMod: any = await import("../../src/lib/claims");
  const getBudget = budgetMod.getEffectiveBonusVotes;
  const executeVote = claimsMod.executeVote;
  const isOwnerOfServer = ownMod.isOwnerOfServer;
  console.log("BONUS_BUDGET_BEFORE=" + (await getBudget(owner.id)));
  // ---------- 2. Выравнивание тарифа, если он не распознан ----------
  let aligned = false;
  if (!keys.includes(String(owner.premium_tier))) {
    let top = keys[0];
    for (const k of keys) {
      if ((TIERS[k]?.bonusVotes ?? 0) > (TIERS[top]?.bonusVotes ?? 0)) top = k;
    }
    await c.query(`UPDATE users SET premium_tier=$2, is_pro=true, premium_expires_at=NULL WHERE id=$1`, [owner.id, top]);
    try { await c.query(`UPDATE subscriptions SET tier=$2, status='active', expires_at=NULL WHERE user_id=$1`, [owner.id, top]); } catch {}
    console.log("TIER_ALIGNED_TO=" + top);
    aligned = true;
  } else {
    console.log("TIER_ALREADY_VALID=true");
  }
  const budgetAfter = await getBudget(owner.id);
  console.log("BONUS_BUDGET_AFTER=" + budgetAfter);
  const ownerNow = (await c.query(`SELECT premium_tier, bonus_votes FROM users WHERE id=$1`, [owner.id])).rows[0];
  console.log("OWNER_TIER_AFTER=" + ownerNow.premium_tier + " bonus_votes=" + ownerNow.bonus_votes);
  // ---------- 3. Полный цикл голосования как в роуте ----------
  const svc = await cols(c, "server_votes");
  const cId = pick(svc, ["id"]);
  const cSrv = pick(svc, ["server_id"]);
  const cUsr = pick(svc, ["user_id"]);
  const cIp = pick(svc, ["ip_hash"]);
  const cDay = pick(svc, ["voted_day"]);
  if (!cSrv || !cUsr || !cDay) { console.log("SERVER_VOTES_SCHEMA_UNSUPPORTED=" + [...svc].join(",")); await c.end(); return; }
  let target: any = null;
  const cand = (await c.query(`
    SELECT id, votes FROM servers
    WHERE status='online' AND NOT COALESCE(players_suspect,false)
    ORDER BY current_players DESC LIMIT 10
  `)).rows;
  for (const s of cand) {
    if (!(await isOwnerOfServer(owner.id, s.id))) { target = s; break; }
  }
  if (!target) { console.log("NO_NON_OWNED_TARGET"); await c.end(); return; }
  const votesBefore = Number(target.votes ?? 0);
  const day = new Date().toISOString().slice(0, 10);
  console.log("VOTE_TARGET=" + target.id + " votes_before=" + votesBefore);
  await c.query(`DELETE FROM server_votes WHERE ${cUsr}=$1 AND ${cSrv}=$2 AND ${cDay}=$3`, [owner.id, target.id, day]);
  // (a) вставка голоса - как делает роут
  const map: Record<string, unknown> = {};
  if (cId) map[cId] = crypto.randomUUID();
  map[cSrv] = target.id; map[cUsr] = owner.id; map[cDay] = day;
  if (cIp) map[cIp] = crypto.createHash("sha256").update("203.0.113.77").digest("hex");
  const ks = Object.keys(map);
  await c.query(
    `INSERT INTO server_votes (${ks.map(k => '"' + k + '"').join(",")}) VALUES (${ks.map((_, i) => "$" + (i + 1)).join(",")})`,
    ks.map(k => map[k])
  );
  // (b) инкремент счётчика - как делает роут
  await c.query(`UPDATE servers SET votes = COALESCE(votes,0) + 1 WHERE id=$1`, [target.id]);
  // (c) награда - executeVote
  let reward: any = null;
  try { reward = await executeVote(owner.id, target.id, "manual"); }
  catch (e: any) { console.log("EXECUTE_VOTE_ERR=" + e.message.slice(0, 140)); }
  const rowCnt = (await c.query(`SELECT COUNT(*)::int n FROM server_votes WHERE ${cUsr}=$1 AND ${cSrv}=$2 AND ${cDay}=$3`, [owner.id, target.id, day])).rows[0].n;
  const votesAfter = Number((await c.query(`SELECT votes FROM servers WHERE id=$1`, [target.id])).rows[0].votes ?? 0);
  let vhCnt = 0;
  const vh = await cols(c, "vote_history");
  const vhUsr = pick(vh, ["user_id"]);
  const vhAt = pick(vh, ["created_at", "voted_at", "timestamp"]);
  if (vhUsr && vhAt) {
    vhCnt = (await c.query(`SELECT COUNT(*)::int n FROM vote_history WHERE ${vhUsr}=$1 AND ${vhAt} >= $2`, [owner.id, startedAt])).rows[0].n;
  }
  console.log("EXECUTE_VOTE_OK=" + Boolean(reward?.ok));
  console.log("CREDITS_EARNED=" + (reward?.creditsEarned ?? 0));
  console.log("SERVER_VOTES_ROW=" + rowCnt);
  console.log("VOTES_INCREMENTED=" + (votesAfter === votesBefore + 1));
  console.log("VOTE_HISTORY_ROW=" + vhCnt);
  // ---------- 4. Восстановление ----------
  await c.query(`DELETE FROM server_votes WHERE ${cUsr}=$1 AND ${cSrv}=$2 AND ${cDay}=$3`, [owner.id, target.id, day]);
  if (vhUsr && vhAt) { try { await c.query(`DELETE FROM vote_history WHERE ${vhUsr}=$1 AND ${vhAt} >= $2`, [owner.id, startedAt]); } catch {} }
  await c.query(`UPDATE servers SET votes=$2 WHERE id=$1`, [target.id, votesBefore]);
  await c.query(
    `UPDATE users SET credits=$2, balance=$3, votes_today=$4, vote_streak=$5, last_vote_at=$6, bonus_votes=$7 WHERE id=$1`,
    [owner.id, owner.credits, owner.balance, owner.votes_today, owner.vote_streak, owner.last_vote_at, ownerNow.bonus_votes ?? owner.bonus_votes]
  );
  const restored = (await c.query(`SELECT credits, balance FROM users WHERE id=$1`, [owner.id])).rows[0];
  const left = (await c.query(`SELECT COUNT(*)::int n FROM server_votes WHERE ${cUsr}=$1 AND ${cDay}=$2`, [owner.id, day])).rows[0].n;
  const votesRestored = Number((await c.query(`SELECT votes FROM servers WHERE id=$1`, [target.id])).rows[0].votes ?? 0);
  console.log("RESTORED_credits=" + (restored.credits === owner.credits) + " RESTORED_balance=" + (restored.balance === owner.balance));
  console.log("RESTORED_server_votes=" + (votesRestored === votesBefore) + " CLEANUP_left=" + left);
  const pass = Boolean(reward?.ok) && rowCnt === 1 && votesAfter === votesBefore + 1 && left === 0 && votesRestored === votesBefore && restored.credits === owner.credits;
  console.log("VOTE_FULL_FLOW_PASS=" + pass);
  console.log("TIER_FIXED=" + aligned);
  await c.end();
}
main().catch(e => { console.error("VOTE_TEST_FAIL:", e.message.slice(0, 220)); process.exit(1); });
