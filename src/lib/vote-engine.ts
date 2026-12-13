import { eq, and, gte, sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { users, servers, voteHistory, transactions } from "../../packages/db/src/schema";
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
/**
 * Calculate the effective multiplier for a user.
 * Social bonuses stack multiplicatively but cap at 1.25 for both linked.
 * PRO adds another 1.5x.
 */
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
  if (!u) return 1.0;
  let mult = 1.0;
  // Social bonus
  if (u.discordLinked && u.telegramLinked) {
    mult *= 1.25; // both linked = better than 1.1 * 1.1
  } else if (u.discordLinked) {
    mult *= 1.10;
  } else if (u.telegramLinked) {
    mult *= 1.10;
  }
  // PRO bonus
  if (u.isPro) {
    mult *= 1.50;
  }
  // Admin-set override (bonusMultiplier column)
  const adminMult = Number(u.bonusMultiplier ?? 1);
  if (adminMult > 1) {
    mult *= adminMult;
  }
  return Math.round(mult * 100) / 100;
}
/**
 * Check if user can vote for a specific server.
 */
export async function canVote(userId: string, serverId: string): Promise<{ allowed: boolean; reason?: string; cooldownMs?: number }> {
  const now = new Date();
  const cooldownStart = new Date(now.getTime() - VOTE_COOLDOWN_HOURS * 3600 * 1000);
  // Check cooldown for this server
  const [lastVote] = await db
    .select({ votedAt: voteHistory.votedAt })
    .from(voteHistory)
    .where(and(
      eq(voteHistory.userId, userId),
      eq(voteHistory.serverId, serverId),
      gte(voteHistory.votedAt, cooldownStart)
    ))
    .orderBy(sql`${voteHistory.votedAt} DESC`)
    .limit(1);
  if (lastVote) {
    const elapsed = now.getTime() - lastVote.votedAt.getTime();
    const remaining = VOTE_COOLDOWN_HOURS * 3600 * 1000 - elapsed;
    if (remaining > 0) {
      return { allowed: false, reason: "COOLDOWN", cooldownMs: remaining };
    }
  }
  // Check daily limit
  const dayStart = new Date(now);
  dayStart.setUTCHours(0, 0, 0, 0);
  const [dailyCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(voteHistory)
    .where(and(
      eq(voteHistory.userId, userId),
      gte(voteHistory.votedAt, dayStart)
    ));
  if (dailyCount && dailyCount.count >= MAX_DAILY_VOTES) {
    return { allowed: false, reason: "DAILY_LIMIT" };
  }
  return { allowed: true };
}
/**
 * Execute a vote and credit the user.
 */
export async function executeVote(
  userId: string,
  serverId: string,
  source: "manual" | "autovote" | "premium" = "manual"
): Promise<VoteResult> {
  // Validate server exists
  const [srv] = await db.select({ id: servers.id }).from(servers).where(eq(servers.id, serverId)).limit(1);
  if (!srv) return { ok: false, creditsEarned: 0, multiplier: 0, newBalance: 0, error: "SERVER_NOT_FOUND" };
  // Check if can vote
  const check = await canVote(userId, serverId);
  if (!check.allowed) {
    return {
      ok: false,
      creditsEarned: 0,
      multiplier: 0,
      newBalance: 0,
      cooldownRemainingMs: check.cooldownMs,
      error: check.reason,
    };
  }
  // Calculate credits
  const multiplier = await getUserMultiplier(userId);
  const creditsEarned = Math.floor(BASE_CREDITS_PER_VOTE * multiplier);
  // Atomic: insert vote + update balance + record transaction
  let newBalance = 0;
  await db.transaction(async (tx) => {
    // Record vote
    await tx.insert(voteHistory).values({
      userId,
      serverId,
      creditsEarned,
      multiplierApplied: String(multiplier),
      source,
    });
    // Update user balance and streak
    const [updated] = await tx
      .update(users)
      .set({
        credits: sql`${users.credits} + ${creditsEarned}`,
        votesToday: sql`${users.votesToday} + 1`,
        lastVoteAt: new Date(),
        voteStreak: sql`${users.voteStreak} + 1`,
      })
      .where(eq(users.id, userId))
      .returning({ credits: users.credits });
    newBalance = updated?.credits ?? 0;
    // Record transaction
    await tx.insert(transactions).values({
      userId,
      type: "credit",
      amount: creditsEarned,
      balanceAfter: newBalance,
      reason: `Vote for server ${serverId} (${source})`,
      serverId,
    });
  });
  return {
    ok: true,
    creditsEarned,
    multiplier,
    newBalance,
  };
}
/**
 * Reset daily vote counters (called by cron).
 */
export async function resetDailyVotes(): Promise<number> {
  const [result] = await db
    .update(users)
    .set({ votesToday: 0 })
    .where(gte(users.votesToday, 1))
    .returning({ id: users.id });
  return result ? 1 : 0; // simplified; real impl returns count
}