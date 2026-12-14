import { and, eq, gt } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { socialBonusGrants, users } from "../../packages/db/src/schema";

export type SocialStatus = {
  discordLinked: boolean;
  telegramLinked: boolean;
  multiplier: number;
  nextBonusAt: Date | null;
};

export function socialBonusCap(): number {
  const n = Number(process.env.SOCIAL_BONUS_CAP ?? 2);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 2;
}

// MUST return a number: profile/panel render it as a React child.
export async function getSocialBonusVotes(userId: string): Promise<number> {
  const rows = await db
    .select({ amount: socialBonusGrants.amount, periodEnd: socialBonusGrants.periodEnd })
    .from(socialBonusGrants)
    .where(and(
      eq(socialBonusGrants.userId, userId),
      eq(socialBonusGrants.rewardType, "bonus_votes"),
      gt(socialBonusGrants.periodEnd, new Date())
    ));
  const sum = rows.reduce((a, r) => a + Number(r.amount ?? 0), 0);
  return Math.min(sum, socialBonusCap());
}

export async function getSocialStatus(userId: string): Promise<SocialStatus> {
  const [u] = await db
    .select({ discordLinked: users.discordLinked, telegramLinked: users.telegramLinked, lastVoteAt: users.lastVoteAt })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!u) return { discordLinked: false, telegramLinked: false, multiplier: 1, nextBonusAt: null };
  let multiplier = 1;
  if (u.discordLinked && u.telegramLinked) multiplier = 1.25;
  else if (u.discordLinked || u.telegramLinked) multiplier = 1.1;
  return {
    discordLinked: Boolean(u.discordLinked),
    telegramLinked: Boolean(u.telegramLinked),
    multiplier,
    nextBonusAt: u.lastVoteAt ? new Date(u.lastVoteAt.getTime() + 12 * 3600_000) : null,
  };
}

export async function linkDiscord(userId: string, discordId: string): Promise<void> {
  await db.update(users).set({ discordLinked: true, discordId }).where(eq(users.id, userId));
}

export async function linkTelegram(userId: string, telegramId: string): Promise<void> {
  await db.update(users).set({ telegramLinked: true, telegramId }).where(eq(users.id, userId));
}

export async function unlinkSocial(userId: string, provider: "discord" | "telegram"): Promise<void> {
  if (provider === "discord") {
    await db.update(users).set({ discordLinked: false, discordId: null }).where(eq(users.id, userId));
  } else {
    await db.update(users).set({ telegramLinked: false, telegramId: null }).where(eq(users.id, userId));
  }
}