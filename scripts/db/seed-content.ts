import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  console.log("=== SEED BLOG ===");
  const blogPosts = [
    { slug: "welcome-to-gameport", title: "Добро пожаловать в GAMEPORT", excerpt: "GAMEPORT - честный мониторинг игровых серверов. Реальный онлайн, пинг и история без фейков.", content: "# Добро пожаловать в GAMEPORT\n\nGAMEPORT создан для игроков, которые ценят честность.\n\n## Что мы делаем\n\n- **Мониторинг 24/7**: опрашиваем серверы каждые 5 минут\n- **Честный рейтинг**: формула учитывает онлайн, голоса, аптайм\n- **Прозрачность**: все данные открыты", category: "Новости", published: true },
    { slug: "how-rating-works", title: "Как считается рейтинг серверов", excerpt: "Прозрачная формула: 45% онлайн, 30% голоса, 25% аптайм + бонусы за VIP.", content: "# Формула рейтинга\n\n- **Онлайн (45%)**: чем больше игроков, тем выше\n- **Голоса (30%)**: за последние 7 дней\n- **Аптайм (25%)**: частота онлайн за 24 часа\n\n## Бонусы\n- VIP: +10%\n- Низкий пинг: бонус", category: "Гайды", published: true },
    { slug: "add-your-server", title: "Как добавить свой сервер", excerpt: "Пошаговая инструкция: от регистрации до подтверждения прав через RCON или DNS.", content: "# Добавление сервера\n\n1. Войдите через Steam на [/login](/login)\n2. Перейдите в [Dashboard → Добавить сервер](/dashboard/add-server)\n3. Подтвердите права через RCON или DNS", category: "Гайды", published: true }
  ];
  for (const post of blogPosts) {
    await c.query(`
      INSERT INTO blog_posts (slug, title, excerpt, content, category, published, published_at, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, now(), now())
      ON CONFLICT (slug) DO UPDATE SET
        title = EXCLUDED.title, excerpt = EXCLUDED.excerpt, content = EXCLUDED.content,
        category = EXCLUDED.category, published = EXCLUDED.published
    `, [post.slug, post.title, post.excerpt, post.content, post.category, post.published]);
    console.log(`✅ Blog: ${post.title}`);
  }
  console.log("\n=== SEED PROMOS ===");
  const promos = [
    { code: "WELCOME2026", discount: 10, type: "percentage", max_uses: 100, expires: "2026-12-31" },
    { code: "NEWYEAR", discount: 500, type: "fixed", max_uses: 50, expires: "2027-01-15" },
    { code: "VIPTEST", discount: 15, type: "percentage", max_uses: 10, expires: "2026-12-25" }
  ];
  for (const p of promos) {
    await c.query(`
      INSERT INTO promo_codes (code, discount, type, max_uses, current_uses, expires_at, is_active, created_at)
      VALUES ($1, $2, $3, $4, 0, $5, true, now())
      ON CONFLICT (code) DO NOTHING
    `, [p.code, p.discount, p.type, p.max_uses, p.expires]);
    console.log(`✅ Promo: ${p.code}`);
  }
  console.log("\n=== SEED GIVEAWAYS ===");
  const giveaways = [
    { title: "VIP подписка на 3 месяца", description: "Разыгрываем VIP подписку на 3 месяца для любого сервера", prize: "VIP подписка", end_date: "2026-12-31T23:59:59" },
    { title: "1000 кредитов GAMEPORT", description: "Кредиты можно потратить в магазине любого сервера", prize: "1000 кредитов", end_date: "2026-12-25T23:59:59" }
  ];
  for (const g of giveaways) {
    await c.query(`
      INSERT INTO giveaways (title, description, prize, end_date, status, participants, created_at)
      VALUES ($1, $2, $3, $4, 'active', 0, now())
      ON CONFLICT DO NOTHING
    `, [g.title, g.description, g.prize, g.end_date]);
    console.log(`✅ Giveaway: ${g.title}`);
  }
  console.log("\n=== ИТОГ ===");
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
}
main().catch(e => { console.error("SEED_FAIL:", e.message); process.exit(1); });
