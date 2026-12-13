import { eq } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { socialBonusGrants } from "../../packages/db/src/schema";
export function socialBonusCap(): number {
  const raw = Number(process.env.SOCIAL_BONUS_CAP ?? 3);
  if (!Number.isFinite(raw) || raw <= 0) return 3;
  return Math.floor(raw);
}
export async function getSocialBonusVotes(userId: string): Promise<number> {
  const now = new Date();
  const rows = await db
    .select({
      amount: socialBonusGrants.amount,
      periodEnd: socialBonusGrants.periodEnd,
    })
    .from(socialBonusGrants)
    .where(eq(socialBonusGrants.userId, userId));
  const sum = rows
    .filter((r) => r.periodEnd > now && Number(r.amount ?? 0) > 0)
    .reduce((acc, r) => acc + Number(r.amount ?? 0), 0);
  return Math.min(sum, socialBonusCap());
}