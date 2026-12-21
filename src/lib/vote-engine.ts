import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { users, servers, voteHistory, transactions } from "../../packages/db/src/schema";
import { getEffectiveBonusVotes } from "./vote-budget";
const BASE_CREDITS_PER_VOTE = 5;
const VOTE_COOLDOWN_HOURS = 12;
const MAX_DAILY_VOTES = 10;
export type VoteResult = {
  ok: boolean;
  creditsEarned: number;
  multiplier: number;
  newBalance: number;
  cooldownRemainingMs?: number;
  error?: string;
};
export async function getUserMultiplier(userId: string): Promise<number> {
  const [u] = await db
    .select({
      discordLinked: users.discordLinked,
      telegramLinked: users.telegramLinked,
      isPro: users.isPro,
      bonusMultiplier: users.bonusMultiplier,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!u) return 1;
  let mult = 1;
  if (u.discordLinked && u.telegramLinked) mult *= 1.25;
  else if (u.discordLinked || u.telegramLinked) mult *= 1.1;
  if (u.isPro) mult *= 1.5;
  const adminMult = Number(u.bonusMultiplier ?? 1);
  if (adminMult > 1) mult *= adminMult;
  return Math.round(mult * 100) / 100;
}
export async function canVote(userId: string, serverId: string): Promise<{ allowed: boolean; reason?: string; cooldownMs?: number }> {
  const now = new Date();
  const cooldownStart = new Date(now.getTime() - VOTE_COOLDOWN_HOURS * 3600_000);
  const [last] = await db
    .select({ votedAt: voteHistory.votedAt })
    .from(voteHistory)
    .where(and(eq(voteHistory.userId, userId), eq(voteHistory.serverId, serverId), gte(voteHistory.votedAt, cooldownStart)))
    .orderBy(sql`${voteHistory.votedAt} DESC`)
    .limit(1);
  if (last) {
    const remaining = VOTE_COOLDOWN_HOURS * 3600_000 - (now.getTime() - last.votedAt.getTime());
    if (remaining > 0) return { allowed: false, reason: "COOLDOWN", cooldownMs: remaining };
  }
  const dayStart = new Date(now);
  dayStart.setUTCHours(0, 0, 0, 0);
  const [daily] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(voteHistory)
    .where(and(eq(voteHistory.userId, userId), gte(voteHistory.votedAt, dayStart)));
  const paidBudget = 1 + (await getEffectiveBonusVotes(userId));
  const dailyLimit = Math.max(MAX_DAILY_VOTES, paidBudget);
  if ((daily?.count ?? 0) >= dailyLimit) return { allowed: false, reason: "DAILY_LIMIT" };
  return { allowed: true };
}
// neon-http has NO interactive transactions: use single-statement atomic UPDATE + separate inserts.
export async function executeVote(
  userId: string,
  serverId: string,
  source: "manual" | "autovote" | "premium" = "manual"
): Promise<VoteResult> {
  const [srv] = await db.select({ id: servers.id }).from(servers).where(eq(servers.id, serverId)).limit(1);
  if (!srv) return { ok: false, creditsEarned: 0, multiplier: 0, newBalance: 0, error: "SERVER_NOT_FOUND" };
  const check = await canVote(userId, serverId);
  if (!check.allowed) {
    return { ok: false, creditsEarned: 0, multiplier: 0, newBalance: 0, cooldownRemainingMs: check.cooldownMs, error: check.reason };
  }
  const multiplier = await getUserMultiplier(userId);
  const creditsEarned = Math.floor(BASE_CREDITS_PER_VOTE * multiplier);
  try {
    await db.insert(voteHistory).values({
      userId,
      serverId,
      creditsEarned,
      multiplierApplied: String(multiplier),
      source,
    });
  } catch {
    return { ok: false, creditsEarned: 0, multiplier, newBalance: 0, error: "VOTE_HISTORY_INSERT_FAILED" };
  }
  let newBalance = 0;
  try {
    const [upd] = await db
      .update(users)
      .set({
        credits: sql`${users.credits} + ${creditsEarned}`,
        votesToday: sql`${users.votesToday} + 1`,
        lastVoteAt: new Date(),
        voteStreak: sql`${users.voteStreak} + 1`,
      })
      .where(eq(users.id, userId))
      .returning({ credits: users.credits });
    newBalance = upd?.credits ?? 0;
  } catch {
    return { ok: false, creditsEarned: 0, multiplier, newBalance: 0, error: "CREDIT_UPDATE_FAILED" };
  }
  try {
    await db.insert(transactions).values({
      userId,
      type: "credit",
      amount: creditsEarned,
      balanceAfter: newBalance,
      reason: `Vote for server ${serverId} (${source})`,
      serverId,
    });
  } catch {
    // ledger best-effort; credits already granted atomically
  }
  return { ok: true, creditsEarned, multiplier, newBalance };
}
export async function resetDailyVotes(): Promise<number> {
  const rows = await db.update(users).set({ votesToday: 0 }).where(gte(users.votesToday, 1)).returning({ id: users.id });
  return rows.length;
}