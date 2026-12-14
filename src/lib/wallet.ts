import { eq, desc, and, gte, sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { users, transactions, voteHistory } from "../../packages/db/src/schema";
export type WalletSummary = {
  balance: number;
  totalEarned: number;
  totalSpent: number;
  votesThisWeek: number;
  streak: number;
  multiplier: number;
};
export type TransactionRow = {
  id: string;
  type: string;
  amount: number;
  balanceAfter: number;
  reason: string;
  createdAt: Date;
};
export async function getWalletSummary(userId: string): Promise<WalletSummary> {
  const [u] = await db
    .select({ credits: users.credits, voteStreak: users.voteStreak, bonusMultiplier: users.bonusMultiplier })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!u) throw new Error("USER_NOT_FOUND");
  const weekAgo = new Date(Date.now() - 7 * 86400_000);
  const [earned] = await db
    .select({ total: sql<number>`coalesce(sum(${transactions.amount}), 0)::int` })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.type, "credit")));
  const [spent] = await db
    .select({ total: sql<number>`coalesce(sum(abs(${transactions.amount})), 0)::int` })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.type, "debit")));
  const [votesWeek] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(voteHistory)
    .where(and(eq(voteHistory.userId, userId), gte(voteHistory.votedAt, weekAgo)));
  return {
    balance: u.credits ?? 0,
    totalEarned: earned?.total ?? 0,
    totalSpent: spent?.total ?? 0,
    votesThisWeek: votesWeek?.count ?? 0,
    streak: u.voteStreak ?? 0,
    multiplier: Number(u.bonusMultiplier ?? 1),
  };
}
export async function getTransactions(userId: string, limit = 50, offset = 0): Promise<TransactionRow[]> {
  return db
    .select({
      id: transactions.id,
      type: transactions.type,
      amount: transactions.amount,
      balanceAfter: transactions.balanceAfter,
      reason: transactions.reason,
      createdAt: transactions.createdAt,
    })
    .from(transactions)
    .where(eq(transactions.userId, userId))
    .orderBy(desc(transactions.createdAt))
    .limit(limit)
    .offset(offset);
}
// Atomic overdraft-safe debit: single conditional UPDATE ... RETURNING (neon-http has no transactions).
export async function deductCredits(userId: string, amount: number, reason: string, referenceId?: string, serverId?: string): Promise<boolean> {
  if (amount <= 0) return false;
  const [upd] = await db
    .update(users)
    .set({ credits: sql`${users.credits} - ${amount}` })
    .where(and(eq(users.id, userId), gte(users.credits, amount)))
    .returning({ credits: users.credits });
  if (!upd) return false;
  try {
    await db.insert(transactions).values({
      userId,
      type: "debit",
      amount: -amount,
      balanceAfter: upd.credits,
      reason,
      referenceId: referenceId ?? null,
      serverId: serverId ?? null,
    });
  } catch {}
  return true;
}
export async function refundCredits(userId: string, amount: number, reason: string, referenceId?: string): Promise<void> {
  const [upd] = await db
    .update(users)
    .set({ credits: sql`${users.credits} + ${amount}` })
    .where(eq(users.id, userId))
    .returning({ credits: users.credits });
  try {
    await db.insert(transactions).values({
      userId,
      type: "refund",
      amount,
      balanceAfter: upd?.credits ?? 0,
      reason,
      referenceId: referenceId ?? null,
    });
  } catch {}
}