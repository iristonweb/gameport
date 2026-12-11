import { and, eq, gt, lt, desc, sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { serverBoosts, servers, users } from "../../packages/db/src/schema";
export const BOOST_HOURS = 24;
export async function activateBooster(userId: string, serverId: string): Promise<{ ok: boolean; error?: string; endsAt?: string }> {
  const srv = (await db.select({ id: servers.id }).from(servers).where(eq(servers.id, serverId)).limit(1))[0];
  if (!srv) return { ok: false, error: "SERVER_NOT_FOUND" };
  const deducted = await db
    .update(users)
    .set({ boosters: sql`${users.boosters} - 1` })
    .where(and(eq(users.id, userId), gt(users.boosters, 0)))
    .returning({ boosters: users.boosters });
  if (deducted.length === 0) return { ok: false, error: "NO_BOOSTERS" };
  try {
    const now = new Date();
    const existing = await db
      .select()
      .from(serverBoosts)
      .where(and(
        eq(serverBoosts.serverId, serverId),
        eq(serverBoosts.userId, userId),
        eq(serverBoosts.status, "active"),
        gt(serverBoosts.endsAt, now)
      ))
      .limit(1);
    let endsAt: Date;
    if (existing[0]) {
      const base = existing[0].endsAt > now ? existing[0].endsAt : now;
      endsAt = new Date(base.getTime() + BOOST_HOURS * 3600000);
      await db.update(serverBoosts).set({ endsAt, status: "active" }).where(eq(serverBoosts.id, existing[0].id));
    } else {
      endsAt = new Date(now.getTime() + BOOST_HOURS * 3600000);
      await db.insert(serverBoosts).values({ serverId, userId, startsAt: now, endsAt, status: "active" });
    }
    await db.update(servers).set({ isVip: true }).where(eq(servers.id, serverId));
    return { ok: true, endsAt: endsAt.toISOString() };
  } catch (e) {
    await db.update(users).set({ boosters: sql`${users.boosters} + 1` }).where(eq(users.id, userId));
    console.error("[activateBooster]", e);
    return { ok: false, error: "BOOST_FAILED" };
  }
}
export async function getActiveBoostsForUser(userId: string, limit: number) {
  return db
    .select({ serverId: serverBoosts.serverId, endsAt: serverBoosts.endsAt })
    .from(serverBoosts)
    .where(and(
      eq(serverBoosts.userId, userId),
      eq(serverBoosts.status, "active"),
      gt(serverBoosts.endsAt, new Date())
    ))
    .orderBy(desc(serverBoosts.endsAt))
    .limit(limit);
}
export async function expireOldBoosts(): Promise<number> {
  const now = new Date();
  const expired = await db
    .update(serverBoosts)
    .set({ status: "expired" })
    .where(and(eq(serverBoosts.status, "active"), lt(serverBoosts.endsAt, now)))
    .returning({ id: serverBoosts.id });
  await db
    .update(servers)
    .set({ isVip: false })
    .where(sql`${servers.id} NOT IN (SELECT DISTINCT ${serverBoosts.serverId} FROM ${serverBoosts} WHERE ${serverBoosts.status} = 'active' AND ${serverBoosts.endsAt} > ${now})`);
  return expired.length;
}