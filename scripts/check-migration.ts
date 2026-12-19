import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq, sql } from "drizzle-orm";
import * as schema from "../packages/db/src/schema/index.js";
async function main() {
  const DATABASE_URL = process.env.DATABASE_URL;
  if (!DATABASE_URL) {
    console.error("❌ DATABASE_URL не задан");
    process.exit(1);
  }
  const pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  const db = drizzle(pool, { schema });
  console.log("\n🔧 GAMEPORT MIGRATION FIX\n");
  console.log("=" .repeat(60));
  // 1. Создаём недостающие таблицы
  console.log("\n📊 1. Создаём недостающие таблицы:");
  console.log("-".repeat(60));
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS subscriptions (
        id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        tier TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        features JSONB DEFAULT '{}',
        expires_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    console.log("✅ subscriptions table created");
  } catch (e: any) {
    console.log("⚠️  subscriptions table error:", e.message);
  }
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS subscription_history (
        id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        action TEXT NOT NULL,
        tier TEXT NOT NULL,
        duration TEXT NOT NULL,
        granted_by TEXT REFERENCES users(id),
        reason TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    console.log("✅ subscription_history table created");
  } catch (e: any) {
    console.log("⚠️  subscription_history table error:", e.message);
  }
  // 2. Статистика БД
  console.log("\n📊 2. СТАТИСТИКА БАЗЫ ДАННЫХ:");
  console.log("-".repeat(60));
  const gamesCount = await db.select({ count: sql<number>`count(*)` }).from(schema.games);
  const serversCount = await db.select({ count: sql<number>`count(*)` }).from(schema.servers);
  const usersCount = await db.select({ count: sql<number>`count(*)` }).from(schema.users);
  const activeServersCount = await db.select({ count: sql<number>`count(*)` })
    .from(schema.servers)
    .where(eq(schema.servers.status, "online"));
  console.log(`Игры: ${gamesCount[0].count}`);
  console.log(`Серверы (всего): ${serversCount[0].count}`);
  console.log(`Серверы (онлайн): ${activeServersCount[0].count}`);
  console.log(`Пользователи: ${usersCount[0].count}`);
  // 3. Проверка владельца
  console.log("\n👑 3. ПРОВЕРКА ВЛАДЕЛЬЦА:");
  console.log("-".repeat(60));
  const ADMIN_STEAM_ID = process.env.ADMIN_STEAM_ID;
  if (ADMIN_STEAM_ID) {
    console.log(`ADMIN_STEAM_ID: ${ADMIN_STEAM_ID}`);
    const owner = await db.select().from(schema.users)
      .where(eq(schema.users.steamId, ADMIN_STEAM_ID))
      .limit(1);
    if (owner.length > 0) {
      const user = owner[0];
      console.log(`✅ Владелец найден: ${user.name || user.id}`);
      console.log(`   Роль: ${user.role}`);
      console.log(`   Email: ${user.email || "не указан"}`);
      console.log(`   Steam ID: ${user.steamId}`);
      // Обновляем роль на owner если нужно
      if (user.role !== "owner") {
        await db.update(schema.users)
          .set({ role: "owner" })
          .where(eq(schema.users.id, user.id));
        console.log(`   ✅ Роль обновлена на: owner`);
      }
      // Создаём или обновляем MAX подписку
      console.log("\n💳 4. ВЫДАЧА MAX ПОДПИСКИ:");
      console.log("-".repeat(60));
      const ownerSubscription = await db.select().from(schema.subscriptions)
        .where(eq(schema.subscriptions.userId, user.id))
        .limit(1);
      if (ownerSubscription.length > 0) {
        const sub = ownerSubscription[0];
        console.log(`Текущая подписка: ${sub.tier} (статус: ${sub.status})`);
        // Обновляем на MAX
        await db.update(schema.subscriptions)
          .set({ 
            tier: "enterprise",
            status: "active",
            features: { 
              unlimitedServers: true, 
              unlimitedBoosts: true, 
              prioritySupport: true,
              customDomain: true,
              apiAccess: true
            },
            expiresAt: null,
            updatedAt: new Date()
          })
          .where(eq(schema.subscriptions.userId, user.id));
        console.log(`✅ Подписка обновлена на: ENTERPRISE (бессрочная)`);
      } else {
        // Создаём новую MAX подписку
        await db.insert(schema.subscriptions).values({
          userId: user.id,
          tier: "enterprise",
          status: "active",
          features: { 
            unlimitedServers: true, 
            unlimitedBoosts: true, 
            prioritySupport: true,
            customDomain: true,
            apiAccess: true
          },
          expiresAt: null,
          createdAt: new Date(),
          updatedAt: new Date()
        });
        console.log(`✅ Создана MAX подписка: ENTERPRISE (бессрочная)`);
      }
      // Добавляем запись в историю
      try {
        await db.insert(schema.subscriptionHistory).values({
          userId: user.id,
          action: "granted",
          tier: "enterprise",
          duration: "lifetime",
          grantedBy: null, // null вместо system для избежания FK ошибки
          reason: "Project owner - lifetime enterprise subscription",
          createdAt: new Date()
        });
        console.log(`✅ Добавлена запись в subscription_history`);
      } catch (e: any) {
        console.log(`⚠️  Ошибка добавления в историю: ${e.message}`);
      }
      // Проверяем итоговый статус
      const finalSub = await db.select().from(schema.subscriptions)
        .where(eq(schema.subscriptions.userId, user.id))
        .limit(1);
      if (finalSub.length > 0) {
        const sub = finalSub[0];
        console.log(`\n📋 ИТОГОВАЯ ПОДПИСКА:`);
        console.log(`   Тариф: ${sub.tier}`);
        console.log(`   Статус: ${sub.status}`);
        console.log(`   Истекает: ${sub.expiresAt || "НИКОГДА (бессрочная)"}`);
        console.log(`   Фичи: ${JSON.stringify(sub.features, null, 2)}`);
      }
    } else {
      console.log(`❌ Владелец с ADMIN_STEAM_ID не найден в БД!`);
      console.log(`   Создаём нового пользователя...`);
      const newUserId = `steam:${ADMIN_STEAM_ID}`;
      await db.insert(schema.users).values({
        id: newUserId,
        steamId: ADMIN_STEAM_ID,
        name: "Project Owner",
        role: "owner",
        createdAt: new Date(),
        updatedAt: new Date()
      });
      console.log(`✅ Создан пользователь: ${newUserId}`);
      // Создаём подписку для нового пользователя
      await db.insert(schema.subscriptions).values({
        userId: newUserId,
        tier: "enterprise",
        status: "active",
        features: { 
          unlimitedServers: true, 
          unlimitedBoosts: true, 
          prioritySupport: true,
          customDomain: true,
          apiAccess: true
        },
        expiresAt: null,
        createdAt: new Date(),
        updatedAt: new Date()
      });
      console.log(`✅ Создана MAX подписка для нового пользователя`);
    }
  } else {
    console.log(`⚠️  ADMIN_STEAM_ID не задан в .env`);
  }
  // 5. Популярные игры (топ-10 по количеству серверов)
  console.log("\n🎮 5. ТОП-10 ИГР (по количеству серверов):");
  console.log("-".repeat(60));
  const topGames = await db
    .select({
      gameName: schema.games.name,
      serverCount: sql<number>`count(${schema.servers.id})`,
      isFeatured: schema.games.isFeatured
    })
    .from(schema.games)
    .leftJoin(schema.servers, eq(schema.games.id, schema.servers.gameId))
    .groupBy(schema.games.id, schema.games.name, schema.games.isFeatured)
    .orderBy(sql<number>`count(${schema.servers.id}) desc`)
    .limit(10);
  topGames.forEach((g, i) => {
    const featured = g.isFeatured ? "⭐" : "";
    console.log(`${i + 1}. ${g.gameName}: ${g.serverCount} серверов ${featured}`);
  });
  // 6. Проверка всех таблиц
  console.log("\n⚙️  6. ПРОВЕРКА КЛЮЧЕВЫХ ТАБЛИЦ:");
  console.log("-".repeat(60));
  const tables = [
    "games", "servers", "users", "subscriptions", "subscriptionHistory",
    "projects", "serverStatusSnapshots", "shopProducts", "shopOrders", 
    "transactions", "tickets", "promoCodes", "giveaways", "blogPosts",
    "voteHistory", "socialBonusGrants"
  ];
  for (const table of tables) {
    try {
      const schemaTable = (schema as any)[table];
      if (schemaTable) {
        const count = await db.select({ count: sql<number>`count(*)` }).from(schemaTable);
        console.log(`${table.padEnd(25)} ${count[0].count} записей`);
      } else {
        console.log(`${table.padEnd(25)} ❌ НЕ НАЙДЕНА В СХЕМЕ`);
      }
    } catch (e: any) {
      console.log(`${table.padEnd(25)} ⚠️  ОШИБКА: ${e.message.slice(0, 50)}`);
    }
  }
  console.log("\n" + "=".repeat(60));
  console.log("✅ Миграция завершена\n");
  await pool.end();
}
main().catch((err) => {
  console.error("❌ Критическая ошибка:", err);
  process.exit(1);
});
