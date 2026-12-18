import { db } from "./packages/db/src/client";
import { games, servers, users, subscriptions } from "./packages/db/src/schema";
import { eq, sql, desc, and } from "drizzle-orm";
const g = await db.select({ c: sql<number>`count(*)` }).from(games);
const s = await db.select({ c: sql<number>`count(*)` }).from(servers);
const u = await db.select({ c: sql<number>`count(*)` }).from(users);
const online = await db.select({ c: sql<number>`count(*)` }).from(servers).where(eq(servers.status, "online"));
console.log(`Игры: ${g[0].c} | Серверы: ${s[0].c} (онлайн: ${online[0].c}) | Юзеры: ${u[0].c}`);
const adminId = process.env.ADMIN_STEAM_ID;
console.log(`\nADMIN_STEAM_ID: ${adminId || "НЕ ЗАДАН"}`);
if (adminId) {
  const owner = await db.select().from(users).where(eq(users.steamId, adminId)).limit(1);
  if (owner.length) {
    const o = owner[0];
    console.log(`Владелец: ${o.steamName} | роль: ${o.role}`);
    const sub = await db.select().from(subscriptions).where(eq(subscriptions.userId, o.id)).limit(1);
    console.log(sub.length
      ? `Подписка: ${sub[0].tier} до ${sub[0].expiresAt}`
      : `⚠️ ПОДПИСКИ НЕТ - нужно выдать MAX`);
  } else console.log("❌ Владелец не найден в БД");
}
const top = await db.select({
  name: games.name, slug: games.slug, featured: games.isFeatured,
  cnt: sql<number>`count(${servers.id})`
}).from(games).leftJoin(servers, eq(games.id, servers.gameId))
 .groupBy(games.id).orderBy(desc(sql<number>`count(${servers.id})`)).limit(15);
console.log("\nТОП-15 ИГР:");
top.forEach((t, i) => console.log(`  ${i+1}. ${t.name} [${t.slug}] - ${t.cnt} серверов ${t.featured ? "⭐" : ""}`));
process.exit(0);
