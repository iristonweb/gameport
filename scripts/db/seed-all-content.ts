import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
async function main() {
  const url = norm(process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "");
  const c = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await c.connect();
  console.log("=== SEED BLOG POSTS ===");
  const blogPosts = [
    {
      slug: "welcome-to-gameport",
      title: "Добро пожаловать в GAMEPORT",
      excerpt: "GAMEPORT - это честный мониторинг игровых серверов. Мы показываем реальный онлайн, пинг и историю без фейков и накруток.",
      content: "# Добро пожаловать в GAMEPORT\n\nGAMEPORT создан для игроков, которые ценят честность. Мы не накручиваем цифры, не показываем мёртвые серверы и не продаём места в топе.\n\n## Что мы делаем\n\n- **Мониторинг 24/7**: опрашиваем серверы каждые 5 минут через A2S протокол\n- **Честный рейтинг**: формула учитывает онлайн, голоса, аптайм и пинг\n- **Прозрачность**: все данные открыты, никаких скрытых алгоритмов\n\n## Почему это важно\n\nМногие мониторинги продают места в топе, показывают устаревшие данные или вовсе фейковые серверы. Мы выбрали другой путь - честность и прозрачность.\n\nПрисоединяйтесь к сообществу!",
      category: "Новости",
      published: true
    },
    {
      slug: "how-rating-works",
      title: "Как считается рейтинг серверов",
      excerpt: "Прозрачная формула рейтинга: 45% онлайн, 30% голоса, 25% аптайм + бонусы за VIP и бусты.",
      content: "# Формула рейтинга\n\nМы используем прозрачную формулу для расчёта рейтинга серверов:\n\n## Основные факторы\n\n- **Онлайн (45%)**: чем больше игроков, тем выше рейтинг\n- **Голоса (30%)**: количество голосов за последние 7 дней\n- **Аптайм (25%)**: как часто сервер был онлайн за последние 24 часа\n\n## Бонусы\n\n- **VIP серверы**: +10% к рейтингу\n- **Бусты**: временное увеличение видимости\n- **Низкий пинг**: бонус за пинг < 50ms\n\n## Чего мы НЕ делаем\n\n- Не продаём места в топе\n- Не накручиваем голоса\n- Не показываем мёртвые серверы\n\nРейтинг обновляется каждые 5 минут автоматически.",
      category: "Гайды",
      published: true
    },
    {
      slug: "add-your-server",
      title: "Как добавить свой сервер в GAMEPORT",
      excerpt: "Пошаговая инструкция: от создания аккаунта до подтверждения прав на сервер через RCON или DNS.",
      content: "# Добавление сервера\n\nДобавить сервер в GAMEPORT просто и бесплатно.\n\n## Шаг 1: Регистрация\n\nВойдите через Steam на странице [/login](/login).\n\n## Шаг 2: Добавление сервера\n\nПерейдите в [Dashboard → Добавить сервер](/dashboard/add-server) и введите:\n- IP адрес\n- Порт\n- Игру\n\n## Шаг 3: Подтверждение прав\n\nЧтобы получить доступ к управлению сервером (магазин, статистика), нужно подтвердить права:\n\n### Вариант A: RCON команда\n\nМы отправим уникальный код в чат сервера. Введите его на сайте.\n\n### Вариант B: DNS запись\n\nДобавьте TXT запись `_gameport-verify.yourdomain.com` с указанным кодом.\n\n## Шаг 4: Готово!\n\nПосле подтверждения вы сможете:\n- Настраивать магазин\n- Просматривать детальную статистику\n- Использовать автодонат\n- Участвовать в рейтинге\n\nВопросы? Напишите нам в [тикеты](/dashboard/tickets).",
      category: "Гайды",
      published: true
    }
  ];
  let blogCount = 0;
  for (const post of blogPosts) {
    await c.query(`
      INSERT INTO blog_posts (slug, title, excerpt, content, category, published, published_at, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, now(), now())
      ON CONFLICT (slug) DO UPDATE SET
        title = EXCLUDED.title, excerpt = EXCLUDED.excerpt, content = EXCLUDED.content,
        category = EXCLUDED.category, published = EXCLUDED.published, updated_at = now()
    `, [post.slug, post.title, post.excerpt, post.content, post.category, post.published]);
    blogCount++;
  }
  console.log(`✅ Blog posts seeded: ${blogCount}`);
  console.log("\n=== SEED PROMO CODES ===");
  const promos = [
    { code: "WELCOME2026", discount: 10, type: "percentage", max_uses: 100, expires: "2026-12-31" },
    { code: "NEWYEAR", discount: 500, type: "fixed", max_uses: 50, expires: "2027-01-15" },
    { code: "VIPTEST", discount: 15, type: "percentage", max_uses: 10, expires: "2026-12-25" }
  ];
  let promoCount = 0;
  for (const p of promos) {
    await c.query(`
      INSERT INTO promo_codes (code, discount, type, max_uses, current_uses, expires_at, is_active, created_at)
      VALUES ($1, $2, $3, $4, 0, $5, true, now())
      ON CONFLICT (code) DO NOTHING
    `, [p.code, p.discount, p.type, p.max_uses, p.expires]);
    promoCount++;
  }
  console.log(`✅ Promo codes seeded: ${promoCount}`);
  console.log("\n=== SEED GIVEAWAYS ===");
  const giveaways = [
    { title: "VIP подписка на 3 месяца", description: "Разыгрываем VIP подписку на 3 месяца для любого сервера в GAMEPORT", prize: "VIP подписка на 3 месяца", end_date: "2026-12-31T23:59:59", status: "active" },
    { title: "1000 кредитов GAMEPORT", description: "Кредиты можно потратить в магазине любого сервера или на бусты", prize: "1000 кредитов", end_date: "2026-12-25T23:59:59", status: "active" }
  ];
  let giveawayCount = 0;
  for (const g of giveaways) {
    await c.query(`
      INSERT INTO giveaways (title, description, prize, end_date, status, participants, created_at)
      VALUES ($1, $2, $3, $4, $5, 0, now())
      ON CONFLICT DO NOTHING
    `, [g.title, g.description, g.prize, g.end_date, g.status]);
    giveawayCount++;
  }
  console.log(`✅ Giveaways seeded: ${giveawayCount}`);
  console.log("\n=== FINAL COUNTS ===");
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
