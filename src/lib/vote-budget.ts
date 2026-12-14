import { and, eq, gt } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { socialBonusGrants, users } from "../../packages/db/src/schema";
export function socialCap(): number {
  const n = Number(process.env.SOCIAL_BONUS_CAP ?? 2);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 2;
}
export function globalCap(): number {
  const n = Number(process.env.VOTE_GLOBAL_CAP ?? 21);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 21;
}
export async function getEffectiveBonusVotes(userId: string): Promise<number> {
  const [u] = await db
    .select({ bonusVotes: users.bonusVotes, premiumTier: users.premiumTier, premiumExpiresAt: users.premiumExpiresAt })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!u) return 0;
  const active = u.premiumTier !== "free" && (!u.premiumExpiresAt || u.premiumExpiresAt > new Date());
  const base = active ? Number(u.bonusVotes ?? 0) : 0;
  const rows = await db
    .select({ amount: socialBonusGrants.amount })
    .from(socialBonusGrants)
    .where(and(
      eq(socialBonusGrants.userId, userId),
      eq(socialBonusGrants.rewardType, "bonus_votes"),
      gt(socialBonusGrants.periodEnd, new Date())
    ));
  const social = Math.min(rows.reduce((a, r) => a + Number(r.amount ?? 0), 0), socialCap());
  return Math.min(base + social, globalCap());
}