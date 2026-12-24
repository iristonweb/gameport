import { and, eq, sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { users, payments } from "../../packages/db/src/schema";
export type TierId = "free" | "premium" | "pro" | "max";
export type Period = "month" | "year";
export const TIERS: Record<TierId, {
  title: string;
  monthly: number;
  yearly: number;
  bonusVotes: number;
  boosters: number;
  autoVotesPerServer: number;
}> = {
  free: { title: "Free", monthly: 0, yearly: 0, bonusVotes: 0, boosters: 0, autoVotesPerServer: 0 },
  premium: { title: "Premium", monthly: 35000, yearly: 315000, bonusVotes: 4, boosters: 3, autoVotesPerServer: 3 },
  pro: { title: "Premium PRO", monthly: 65000, yearly: 585000, bonusVotes: 9, boosters: 5, autoVotesPerServer: 5 },
  max: { title: "Premium MAX", monthly: 120000, yearly: 1080000, bonusVotes: 19, boosters: 10, autoVotesPerServer: 10 },
};
export function productId(tier: TierId, period: Period): string { return tier + "-" + period; }
export function priceFor(tier: TierId, period: Period): number { return period === "year" ? TIERS[tier].yearly : TIERS[tier].monthly; }
export function parsePlan(plan: string): { tier: TierId; period: Period } | null {
  const [tier, period] = plan.split("-");
  if (!tier || !period) return null;
  if (!(tier in TIERS)) return null;
  if (period !== "month" && period !== "year") return null;
  return { tier: tier as TierId, period: period as Period };
}
export async function getActivePremium(userId: string) {
  const [u] = await db.select({
    premiumTier: users.premiumTier,
    premiumExpiresAt: users.premiumExpiresAt,
    bonusVotes: users.bonusVotes,
    boosters: users.boosters,
    autoVote: users.autoVote,
  }).from(users).where(eq(users.id, userId)).limit(1);
  if (!u) return null;
  const active = u.premiumTier !== "free" && (!u.premiumExpiresAt || u.premiumExpiresAt > new Date());
  return { ...u, active };
}
export async function applyPremiumFromPayment(paymentId: string): Promise<void> {
  // Atomic claim: prevents double premium extension when webhook and cron overlap.
  const [claimed] = await db
    .update(payments)
    .set({ status: "delivering" })
    .where(
      and(
        eq(payments.id, paymentId),
        sql`(${payments.status} = 'paid' OR (${payments.status} = 'delivering' AND ${payments.paidAt} < now() - interval '10 minutes'))`
      )
    )
    .returning({ id: payments.id });
  if (!claimed) return;
  const revert = async () => {
    await db.update(payments).set({ status: "paid" })
      .where(and(eq(payments.id, paymentId), eq(payments.status, "delivering")));
  };
  try {
    const [pay] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
    if (!pay || !pay.userId) { await revert(); return; }
    const payload = pay.rawPayload as { plan?: string } | null;
    const parsed = payload?.plan ? parsePlan(payload.plan) : null;
    const tier = parsed?.tier ?? "premium";
    const period = parsed?.period ?? "month";
    const cfg = TIERS[tier];
    const days = period === "year" ? 365 : 30;
    const [u] = await db.select({ premiumExpiresAt: users.premiumExpiresAt }).from(users).where(eq(users.id, pay.userId)).limit(1);
    const base = u?.premiumExpiresAt && u.premiumExpiresAt > new Date() ? u.premiumExpiresAt : new Date();
    const until = new Date(base.getTime() + days * 86400000);
    await db.update(users).set({
      isPro: true,
      premiumTier: tier,
      premiumExpiresAt: until,
      bonusVotes: cfg.bonusVotes,
      boosters: sql`COALESCE(${users.boosters}, 0) + ${cfg.boosters}`,
    }).where(eq(users.id, pay.userId));
    await db.update(payments).set({ status: "fulfilled", fulfilledAt: new Date() }).where(eq(payments.id, paymentId));
  } catch (error) {
    await revert();
    throw error;
  }
}