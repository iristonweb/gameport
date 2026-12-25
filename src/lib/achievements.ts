import { and, eq, sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { achievements, userAchievements, dailyChallenges, userStreaks } from "../../packages/db/src/schema";
import { deductCredits, refundCredits } from "@/lib/wallet";
const SEED = [
  { code: "first_vote", name: "Первый голос", category: "voter", rarity: "common", xp: 10, criteria: { type: "votes", value: 1 } },
  { code: "voice_of_fire", name: "Голос у костра", category: "voter", rarity: "rare", xp: 30, criteria: { type: "votes", value: 25 } },
  { code: "first_review", name: "Первый отзыв", category: "reviewer", rarity: "common", xp: 15, criteria: { type: "reviews", value: 1 } },
  { code: "critic", name: "Критик", category: "reviewer", rarity: "epic", xp: 60, criteria: { type: "reviews", value: 20 } },
  { code: "first_server", name: "Свой сигнал", category: "owner", rarity: "rare", xp: 40, criteria: { type: "servers", value: 1 } },
  { code: "tycoon", name: "Тыкан", category: "owner", rarity: "legendary", xp: 120, criteria: { type: "servers", value: 10 } },
  { code: "streak_7", name: "Неделя у огня", category: "social", rarity: "rare", xp: 50, criteria: { type: "streak", value: 7 } },
  { code: "streak_30", name: "Месяц верности", category: "social", rarity: "legendary", xp: 150, criteria: { type: "streak", value: 30 } },
];
export async function ensureSeed() {
  const [{ n }] = await db.select({ n: sql`count(*)` }).from(achievements);
  if (Number(n) > 0) return;
  for (const s of SEED) {
    await db.insert(achievements).values({ code: s.code, name: s.name, category: s.category, rarity: s.rarity, rewardXp: s.xp, criteria: JSON.stringify(s.criteria) }).onConflictDoNothing();
  }
}
function today() { return new Date().toISOString().slice(0, 10); }
export async function recordActivity(userId: string, type: "votes" | "reviews" | "servers", amount = 1) {
  await ensureSeed();
  const d = today();
  // daily challenge upsert
  const [ex] = await db.select().from(dailyChallenges).where(and(eq(dailyChallenges.userId, userId), eq(dailyChallenges.date, d), eq(dailyChallenges.type, type))).limit(1);
  const target = type === "votes" ? 3 : type === "reviews" ? 1 : 1;
  if (ex) {
    const cur = ex.current + amount;
    const done = cur >= ex.target;
    await db.update(dailyChallenges).set({
      current: cur,
      completed: done,
      completedAt: done ? (ex.completedAt ?? new Date()) : null,
      rewardXp: done ? ex.rewardXp : 0,
      rewardCoins: done ? ex.rewardCoins : 0,
    }).where(eq(dailyChallenges.id, ex.id));
  } else {
    await db.insert(dailyChallenges).values({
      userId,
      date: d,
      type,
      target,
      current: amount,
      completed: amount >= target,
      rewardXp: 10,
      rewardCoins: 5,
    }).onConflictDoNothing();
  }
  // streak
  const [st] = await db.select().from(userStreaks).where(eq(userStreaks.userId, userId)).limit(1);
  const activeToday = await hasActivityToday(userId, d);
  if (!st) {
    if (activeToday) await db.insert(userStreaks).values({ userId, current: 1, longest: 1, lastDate: d, xp: 20, coins: 10 }).onConflictDoNothing();
  } else if (activeToday && st.lastDate !== d) {
    let cont = !!st.lastDate && isYesterday(st.lastDate, d);
    if (!cont && st.lastDate && st.freezes > 0) {
      const gap = dayGap(st.lastDate, d);
      const needed = gap - 1;
      if (needed > 0 && st.freezes >= needed) {
        cont = true;
        await db.update(userStreaks).set({ freezes: sql`freezes - ${needed}` }).where(eq(userStreaks.userId, userId));
      }
    }
    const cur = cont ? st.current + 1 : 1;
    const bonus = 20 + Math.min(cur, 10) * 2;
    const coinBonus = 10 + Math.min(cur, 10);
    await db.update(userStreaks).set({
      current: cur,
      longest: Math.max(cur, st.longest),
      lastDate: d,
      xp: sql`xp + ${bonus}`,
      coins: sql`coins + ${coinBonus}`,
    }).where(eq(userStreaks.userId, userId));
  }
  // achievements check
  await checkUnlocks(userId);
}
function isYesterday(a: string, b: string) {
  const da = new Date(a + "T00:00:00Z").getTime();
  const db2 = new Date(b + "T00:00:00Z").getTime();
  return db2 - da === 86400000;
}
async function hasActivityToday(userId: string, d: string) {
  const rows = await db.select({ id: dailyChallenges.id }).from(dailyChallenges).where(and(eq(dailyChallenges.userId, userId), eq(dailyChallenges.date, d))).limit(1);
  return rows.length > 0;
}

function dayGap(a: string, b: string) {
  return Math.round((new Date(b + "T00:00:00Z").getTime() - new Date(a + "T00:00:00Z").getTime()) / 86400000);
}
async function checkUnlocks(userId: string) {
  const all = await db.select().from(achievements);
  const [owned] = await db.select({ c: sql`array_agg(achievement_id)` }).from(userAchievements).where(eq(userAchievements.userId, userId));
  const ownedSet = new Set(((owned?.c as string[]) ?? []));
  const counts = await getUserCounts(userId);
  for (const a of all) {
    if (ownedSet.has(a.id)) continue;
    let crit: any = {};
    try { crit = JSON.parse(a.criteria); } catch {}
    let met = false;
    if (crit.type === "votes") met = counts.votes >= crit.value;
    else if (crit.type === "reviews") met = counts.reviews >= crit.value;
    else if (crit.type === "servers") met = counts.servers >= crit.value;
    else if (crit.type === "streak") met = counts.streak >= crit.value;
    if (met) {
      await db.insert(userAchievements).values({ userId, achievementId: a.id }).onConflictDoNothing();
      await db.update(userStreaks).set({ xp: sql`xp + ${a.rewardXp}` }).where(eq(userStreaks.userId, userId));
    }
  }
}
async function getUserCounts(userId: string) {
  const [st] = await db.select().from(userStreaks).where(eq(userStreaks.userId, userId)).limit(1);
  const votes = await db.select({ n: sql`coalesce(sum(current),0)` }).from(dailyChallenges).where(and(eq(dailyChallenges.userId, userId), eq(dailyChallenges.type, "votes")));
  const reviews = await db.select({ n: sql`coalesce(sum(current),0)` }).from(dailyChallenges).where(and(eq(dailyChallenges.userId, userId), eq(dailyChallenges.type, "reviews")));
  const servers = await db.select({ n: sql`coalesce(sum(current),0)` }).from(dailyChallenges).where(and(eq(dailyChallenges.userId, userId), eq(dailyChallenges.type, "servers")));
  return { votes: Number(votes[0]?.n ?? 0), reviews: Number(reviews[0]?.n ?? 0), servers: Number(servers[0]?.n ?? 0), streak: st?.current ?? 0 };
}
export async function getProgress(userId: string) {
  await ensureSeed();
  const all = await db.select().from(achievements);
  const owned = await db.select({ achievementId: userAchievements.achievementId, unlockedAt: userAchievements.unlockedAt }).from(userAchievements).where(eq(userAchievements.userId, userId));
  const ownedMap = new Map(owned.map((o) => [o.achievementId, o.unlockedAt]));
  const counts = await getUserCounts(userId);
  return all.map((a) => {
    let crit: any = {}; try { crit = JSON.parse(a.criteria); } catch {}
    const cur = crit.type === "votes" ? counts.votes : crit.type === "reviews" ? counts.reviews : crit.type === "servers" ? counts.servers : counts.streak;
    return { code: a.code, name: a.name, category: a.category, rarity: a.rarity, description: a.description, unlocked: ownedMap.has(a.id), unlockedAt: ownedMap.get(a.id) ?? null, progress: Math.min(cur, crit.value ?? 1), target: crit.value ?? 1, rewardXp: a.rewardXp };
  });
}
export async function getStreak(userId: string) {
  const [st] = await db.select().from(userStreaks).where(eq(userStreaks.userId, userId)).limit(1);
  const d = today();
  const ch = await db.select().from(dailyChallenges).where(and(eq(dailyChallenges.userId, userId), eq(dailyChallenges.date, d)));
  return { current: st?.current ?? 0, longest: st?.longest ?? 0, xp: st?.xp ?? 0, coins: st?.coins ?? 0, freezes: st?.freezes ?? 0, challenges: ch.map((c) => ({ type: c.type, current: Math.min(c.current, c.target), target: c.target, completed: c.completed })) };
}
export async function purchaseStreakFreeze(userId: string, price: number, qty = 1) {
  let charged = false;
  try {
    const ok = await deductCredits(userId, price, "streak_freeze_purchase");
    if (!ok) return { ok: false as const, error: "INSUFFICIENT_CREDITS" };
    charged = true;
    await db
      .insert(userStreaks)
      .values({ userId, freezes: qty })
      .onConflictDoUpdate({ target: userStreaks.userId, set: { freezes: sql`freezes + ${qty}` } });
    const [row] = await db
      .select({ freezes: userStreaks.freezes })
      .from(userStreaks)
      .where(eq(userStreaks.userId, userId))
      .limit(1);
    return { ok: true as const, freezes: row?.freezes ?? qty };
  } catch {
    if (charged) {
      try { await refundCredits(userId, price, "streak_freeze_refund"); } catch {}
    }
    return { ok: false as const, error: "WALLET_UNAVAILABLE" };
  }
}
