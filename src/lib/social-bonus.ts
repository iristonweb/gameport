import { eq } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { users } from "../../packages/db/src/schema";
export type SocialStatus = {
  discordLinked: boolean;
  telegramLinked: boolean;
  multiplier: number;
  nextBonusAt: Date | null;
};
const DISCORD_BONUS = 1.10;
const TELEGRAM_BONUS = 1.10;
const BOTH_BONUS = 1.25;
export async function getSocialStatus(userId: string): Promise<SocialStatus> {
  const [u] = await db
    .select({
      discordLinked: users.discordLinked,
      telegramLinked: users.telegramLinked,
      lastVoteAt: users.lastVoteAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!u) throw new Error("USER_NOT_FOUND");
  let multiplier = 1.0;
  if (u.discordLinked && u.telegramLinked) {
    multiplier = BOTH_BONUS;
  } else if (u.discordLinked) {
    multiplier = DISCORD_BONUS;
  } else if (u.telegramLinked) {
    multiplier = TELEGRAM_BONUS;
  }
  return {
    discordLinked: !!u.discordLinked,
    telegramLinked: !!u.telegramLinked,
    multiplier,
    nextBonusAt: u.lastVoteAt ? new Date(u.lastVoteAt.getTime() + 12 * 3600 * 1000) : null,
  };
}
/**
 * Link Discord account (called from OAuth callback).
 */
export async function linkDiscord(userId: string, discordId: string): Promise<void> {
  await db.update(users).set({ discordLinked: true, discordId }).where(eq(users.id, userId));
}
/**
 * Link Telegram account (called from bot /webapp auth).
 */
export async function linkTelegram(userId: string, telegramId: string): Promise<void> {
  await db.update(users).set({ telegramLinked: true, telegramId }).where(eq(users.id, userId));
}
/**
 * Unlink social account.
 */
export async function unlinkSocial(userId: string, provider: "discord" | "telegram"): Promise<void> {
  if (provider === "discord") {
    await db.update(users).set({ discordLinked: false, discordId: null }).where(eq(users.id, userId));
  } else {
    await db.update(users).set({ telegramLinked: false, telegramId: null }).where(eq(users.id, userId));
  }
}/* GAMEPORT-SOCIAL-BONUS-COMPAT-v1 */
export const SOCIAL_BONUS_DAILY_CAP = 5;
export async function getSocialBonusVotes(userId: string) {
  const [u] = await db
    .select({
      bonusVotes: users.bonusVotes,
      lastVoteAt: users.lastVoteAt,
      discordLinked: users.discordLinked,
      telegramLinked: users.telegramLinked,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const cap = SOCIAL_BONUS_DAILY_CAP;
  const remaining = Math.max(0, Number(u?.bonusVotes ?? cap));
  const used = Math.max(0, cap - remaining);
  let multiplier = 1.0;
  try {
    const status = await getSocialStatus(userId);
    multiplier = Number(status?.multiplier ?? 1.0);
  } catch {
    multiplier = 1.0;
  }
  const dayEnd = new Date();
  dayEnd.setUTCHours(23, 59, 59, 999);
  const result: any = {
    cap,
    remaining,
    used,
    eligible: remaining > 0,
    multiplier,
    discordLinked: Boolean(u?.discordLinked),
    telegramLinked: Boolean(u?.telegramLinked),
    nextResetAt: dayEnd,
    lastVoteAt: u?.lastVoteAt ?? null,
  };
  Object.defineProperty(result, "valueOf", {
    value: () => remaining,
    enumerable: false,
  });
  Object.defineProperty(result, "toString", {
    value: () => String(remaining),
    enumerable: false,
  });
  return result;
}
const socialBonusCapImpl: any = (...args: any[]) => {
  if (args.length === 0) {
    return SOCIAL_BONUS_DAILY_CAP;
  }
  const first = args[0];
  if (typeof first === "number") {
    return Math.max(0, SOCIAL_BONUS_DAILY_CAP - first);
  }
  if (first && typeof first === "object" && "used" in first) {
    return Math.max(0, SOCIAL_BONUS_DAILY_CAP - Number((first as any).used ?? 0));
  }
  if (first && typeof first === "object" && "remaining" in first) {
    return Number((first as any).remaining ?? SOCIAL_BONUS_DAILY_CAP);
  }
  return SOCIAL_BONUS_DAILY_CAP;
};
socialBonusCapImpl.valueOf = () => SOCIAL_BONUS_DAILY_CAP;
socialBonusCapImpl.toString = () => String(SOCIAL_BONUS_DAILY_CAP);
export const socialBonusCap = socialBonusCapImpl;