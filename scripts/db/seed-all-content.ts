import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
async function getColumns(c: Client, table: string): Promise<Set<string>> {
  const r = await c.query(`SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`, [table]);
  return new Set(r.rows.map((x: any) => x.column_name));
}
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  console.log("=== SEED BLOG POSTS ===");
  const blogCols = await getColumns(c, "blog_posts");
  const blogPosts = [
    { slug: "welcome-to-gameport", title: "Добро пожаловать в GAMEPORT", excerpt: "GAMEPORT - честный мониторинг игровых серверов. Реальный онлайн, пинг и история без фейков.", content: "# Добро пожаловать в GAMEPORT\n\nGAMEPORT создан для игроков, которые ценят честность.\n\n## Что мы делаем\n\n- **Мониторинг 24/7**: опрашиваем серверы каждые 5 минут\n- **Честный рейтинг**: формула учитывает онлайн, голоса, аптайм\n- **Прозрачность**: все данные открыты", category: "Новости", published: true },
    { slug: "how-rating-works", title: "Как считается рейтинг серверов", excerpt: "Прозрачная формула: 45% онлайн, 30% голоса, 25% аптайм + бонусы за VIP.", content: "# Формула рейтинга\n\n- **Онлайн (45%)**: чем больше игроков, тем выше\n- **Голоса (30%)**: за последние 7 дней\n- **Аптайм (25%)**: частота онлайн за 24 часа\n\n## Бонусы\n- VIP: +10%\n- Низкий пинг: бонус", category: "Гайды", published: true },
    { slug: "add-your-server", title: "Как добавить свой сервер", excerpt: "Пошаговая инструкция: от регистрации до подтверждения прав через RCON или DNS.", content: "# Добавление сервера\n\n1. Войдите через Steam на [/login](/login)\n2. Перейдите в [Dashboard → Добавить сервер](/dashboard/add-server)\n3. Подтвердите права через RCON или DNS", category: "Гайды", published: true },
    { slug: "best-rust-servers-2026", title: "Лучшие серверы Rust 2026", excerpt: "Топ-10 серверов Rust с лучшим онлайном, активным комьюнити и честной админкой.", content: "# Лучшие серверы Rust 2026\n\nМы проанализировали сотни серверов Rust и отобрали лучшие:\n\n## Критерии отбора\n- Стабильный онлайн 24/7\n- Активная админка\n- Честные вайпы\n- Хорошее комьюнити", category: "Обзоры", published: true },
    { slug: "dayz-survival-guide", title: "Гайд по выживанию в DayZ", excerpt: "Как выжить первые часы в DayZ: от поиска еды до постройки базы.", content: "# Гайд по выживанию в DayZ\n\n## Первые часы\n1. Найдите воду и еду\n2. Соберите базовое оружие\n3. Избегайте других игроков", category: "Гайды", published: true },
    { slug: "cs2-competitive-tips", title: "Советы для CS2 Competitive", excerpt: "Как улучшить свой рейтинг в CS2: тактики, коммуникация и тренировка.", content: "# Советы для CS2 Competitive\n\n## Коммуникация\n- Всегда сообщайте о врагах\n- Используйте callouts\n- Координируйте стратегии", category: "Гайды", published: true }
  ];
  let blogCount = 0;
  for (const post of blogPosts) {
    const cols = ["slug", "title", "excerpt", "content", "category", "published"];
    const vals: any[] = [post.slug, post.title, post.excerpt, post.content, post.category, post.published];
    if (blogCols.has("published_at")) { cols.push("published_at"); vals.push(new Date()); }
    if (blogCols.has("created_at")) { cols.push("created_at"); vals.push(new Date()); }
    const placeholders = cols.map((_, i) => `$${i + 1}`).join(", ");
    const setCols = cols.filter(c => c !== "slug");
    const setClauses = setCols.map(col => `${col} = EXCLUDED.${col}`).join(", ");
    try {
      await c.query(`INSERT INTO blog_posts (${cols.join(", ")}) VALUES (${placeholders}) ON CONFLICT (slug) DO UPDATE SET ${setClauses}`, vals);
      blogCount++;
      console.log(`✅ Blog: ${post.title}`);
    } catch (e: any) {
      console.log(`❌ Blog FAIL: ${e.message.slice(0, 100)}`);
    }
  }
  console.log(`BLOG_POSTS_SEEDED=${blogCount}\n`);
  console.log("=== SEED PROMO CODES ===");
  const promoCols = await getColumns(c, "promo_codes");
  const promos = [
    { code: "WELCOME2026", discount: 10, type: "percentage", max_uses: 100, expires: "2026-12-31" },
    { code: "NEWYEAR", discount: 500, type: "fixed", max_uses: 50, expires: "2027-01-15" },
    { code: "VIPTEST", discount: 15, type: "percentage", max_uses: 10, expires: "2026-12-25" },
    { code: "LAUNCH", discount: 20, type: "percentage", max_uses: 1000, expires: "2027-06-01" },
    { code: "STREAMER", discount: 25, type: "percentage", max_uses: 50, expires: "2027-12-31" }
  ];
  let promoCount = 0;
  for (const p of promos) {
    const cols = ["code", "discount", "type", "max_uses", "current_uses", "is_active"];
    const vals: any[] = [p.code, p.discount, p.type, p.max_uses, 0, true];
    if (promoCols.has("expires_at")) { cols.push("expires_at"); vals.push(p.expires); }
    if (promoCols.has("created_at")) { cols.push("created_at"); vals.push(new Date()); }
    const placeholders = cols.map((_, i) => `$${i + 1}`).join(", ");
    try {
      await c.query(`INSERT INTO promo_codes (${cols.join(", ")}) VALUES (${placeholders}) ON CONFLICT (code) DO NOTHING`, vals);
      promoCount++;
      console.log(`✅ Promo: ${p.code}`);
    } catch (e: any) {
      console.log(`❌ Promo FAIL: ${e.message.slice(0, 100)}`);
    }
  }
  console.log(`PROMO_CODES_SEEDED=${promoCount}\n`);
  console.log("=== SEED GIVEAWAYS ===");
  const giveawayCols = await getColumns(c, "giveaways");
  const hasStartDate = giveawayCols.has("start_date");
  const hasEndDate = giveawayCols.has("end_date");
  const giveaways = [
    { title: "VIP подписка на 3 месяца", description: "Разыгрываем VIP подписку на 3 месяца для любого сервера", prize: "VIP подписка", status: "active" },
    { title: "1000 кредитов GAMEPORT", description: "Кредиты можно потратить в магазине любого сервера", prize: "1000 кредитов", status: "active" },
    { title: "Rust Starter Kit", description: "Набор для новичков в Rust: инструменты, ресурсы, оружие", prize: "Starter Kit", status: "active" },
    { title: "CS2 Prime Account", description: "Аккаунт CS2 с Prime статусом и скинами", prize: "CS2 Prime", status: "active" }
  ];
  let giveawayCount = 0;
  for (const g of giveaways) {
    const cols: string[] = ["title", "description", "prize", "status"];
    const vals: any[] = [g.title, g.description, g.prize, g.status];
    if (hasStartDate) { cols.push("start_date"); vals.push(new Date()); }
    if (hasEndDate) { cols.push("end_date"); vals.push(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)); }
    if (giveawayCols.has("participants")) { cols.push("participants"); vals.push(0); }
    if (giveawayCols.has("created_at")) { cols.push("created_at"); vals.push(new Date()); }
    const placeholders = cols.map((_, i) => `$${i + 1}`).join(", ");
    try {
      await c.query(`INSERT INTO giveaways (${cols.join(", ")}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`, vals);
      giveawayCount++;
      console.log(`✅ Giveaway: ${g.title}`);
    } catch (e: any) {
      console.log(`❌ Giveaway FAIL: ${e.message.slice(0, 100)}`);
    }
  }
  console.log(`GIVEAWAYS_SEEDED=${giveawayCount}\n`);
  console.log("=== ПРОВЕРКА ПОДПИСКИ ВЛАДЕЛЬЦА ===");
  const adminId = process.env.ADMIN_STEAM_ID;
  if (adminId) {
    const owner = await c.query(`SELECT id, name, role, is_pro, premium_tier FROM users WHERE steam_id = $1 OR id = 'steam:' || $1 LIMIT 1`, [adminId]);
    if (owner.rows.length > 0) {
      const u = owner.rows[0];
      console.log(`Владелец: ${u.name || u.id}`);
      console.log(`Роль: ${u.role}`);
      console.log(`is_pro: ${u.is_pro}`);
      console.log(`premium_tier: ${u.premium_tier}`);
      if (u.premium_tier !== "enterprise") {
        await c.query(`UPDATE users SET premium_tier = 'enterprise', is_pro = true, pro_expires_at = '2099-12-31 23:59:59' WHERE id = $1`, [u.id]);
        console.log("✅ Обновлена подписка до enterprise");
      }
    } else {
      console.log("❌ Владелец не найден");
    }
  }
  console.log("\n=== ИТОГОВАЯ СТАТИСТИКА ===");
  const counts = await c.query(`
    SELECT 
      (SELECT COUNT(*) FROM users) as users,
      (SELECT COUNT(*) FROM games) as games,
      (SELECT COUNT(*) FROM servers) as servers,
      (SELECT COUNT(*) FROM blog_posts WHERE published = true) as blogs,
      (SELECT COUNT(*) FROM promo_codes WHERE is_active = true) as promos,
      (SELECT COUNT(*) FROM giveaways WHERE status = 'active') as giveaways
  `);
  const r = counts.rows[0];
  console.log(`users: ${r.users}`);
  console.log(`games: ${r.games}`);
  console.log(`servers: ${r.servers}`);
  console.log(`blog_posts: ${r.blogs}`);
  console.log(`promo_codes: ${r.promos}`);
  console.log(`giveaways: ${r.giveaways}`);
  await c.end();
  console.log("\n✅ SEED COMPLETE");
}
main().catch(e => { console.error("SEED_FATAL:", e.message); process.exit(1); });
