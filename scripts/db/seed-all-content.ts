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
  const url = norm(process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "");
  const c = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await c.connect();
  // === BLOG POSTS ===
  console.log("=== SEED BLOG ===");
  const blogCols = await getColumns(c, "blog_posts");
  const blogPosts = [
    { slug: "welcome-to-gameport", title: "Добро пожаловать в GAMEPORT", excerpt: "GAMEPORT - честный мониторинг игровых серверов. Реальный онлайн, пинг и история без фейков.", content: "# Добро пожаловать в GAMEPORT\n\nGAMEPORT создан для игроков, которые ценят честность.\n\n## Что мы делаем\n\n- **Мониторинг 24/7**: опрашиваем серверы каждые 5 минут\n- **Честный рейтинг**: формула учитывает онлайн, голоса, аптайм\n- **Прозрачность**: все данные открыты", category: "Новости", published: true },
    { slug: "how-rating-works", title: "Как считается рейтинг серверов", excerpt: "Прозрачная формула: 45% онлайн, 30% голоса, 25% аптайм + бонусы за VIP.", content: "# Формула рейтинга\n\n- **Онлайн (45%)**: чем больше игроков, тем выше\n- **Голоса (30%)**: за последние 7 дней\n- **Аптайм (25%)**: частота онлайн за 24 часа\n\n## Бонусы\n- VIP: +10%\n- Низкий пинг: бонус", category: "Гайды", published: true },
    { slug: "add-your-server", title: "Как добавить свой сервер", excerpt: "Пошаговая инструкция: от регистрации до подтверждения прав через RCON или DNS.", content: "# Добавление сервера\n\n1. Войдите через Steam на [/login](/login)\n2. Перейдите в [Dashboard → Добавить сервер](/dashboard/add-server)\n3. Подтвердите права через RCON или DNS", category: "Гайды", published: true }
  ];
  let blogCount = 0;
  for (const post of blogPosts) {
    const hasPublishedAt = blogCols.has("published_at");
    const hasCreatedAt = blogCols.has("created_at");
    const hasUpdatedAt = blogCols.has("updated_at");
    const cols = ["slug", "title", "excerpt", "content", "category", "published"];
    const vals: any[] = [post.slug, post.title, post.excerpt, post.content, post.category, post.published];
    if (hasPublishedAt) { cols.push("published_at"); vals.push(new Date()); }
    if (hasCreatedAt) { cols.push("created_at"); vals.push(new Date()); }
    const placeholders = cols.map((_, i) => `$${i + 1}`).join(", ");
    const setCols = cols.filter(c => c !== "slug");
    const setClauses = setCols.map((col, i) => `${col} = EXCLUDED.${col}`).join(", ");
    try {
      await c.query(
        `INSERT INTO blog_posts (${cols.join(", ")}) VALUES (${placeholders})
         ON CONFLICT (slug) DO UPDATE SET ${setClauses}`,
        vals
      );
      blogCount++;
      console.log(`✅ Blog: ${post.title}`);
    } catch (e: any) {
      console.log(`❌ Blog FAIL: ${e.message.slice(0, 100)}`);
    }
  }
  console.log(`BLOG_POSTS_SEEDED=${blogCount}\n`);
  // === PROMO CODES ===
  console.log("=== SEED PROMOS ===");
  const promoCols = await getColumns(c, "promo_codes");
  const promos = [
    { code: "WELCOME2026", discount: 10, type: "percentage", max_uses: 100, expires: "2026-12-31" },
    { code: "NEWYEAR", discount: 500, type: "fixed", max_uses: 50, expires: "2027-01-15" },
    { code: "VIPTEST", discount: 15, type: "percentage", max_uses: 10, expires: "2026-12-25" }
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
  // === GIVEAWAYS ===
  console.log("=== SEED GIVEAWAYS ===");
  const giveawayCols = await getColumns(c, "giveaways");
  const giveaways = [
    { title: "VIP подписка на 3 месяца", description: "Разыгрываем VIP подписку на 3 месяца для любого сервера", prize: "VIP подписка", end_date: "2026-12-31T23:59:59", status: "active" },
    { title: "1000 кредитов GAMEPORT", description: "Кредиты можно потратить в магазине любого сервера", prize: "1000 кредитов", end_date: "2026-12-25T23:59:59", status: "active" }
  ];
  // Проверяем обязательные колонки
  const hasStartDate = giveawayCols.has("start_date");
  const hasEndDate = giveawayCols.has("end_date");
  let giveawayCount = 0;
  for (const g of giveaways) {
    const cols: string[] = ["title", "description", "prize", "status"];
    const vals: any[] = [g.title, g.description, g.prize, g.status];
    if (hasStartDate) { cols.push("start_date"); vals.push(new Date()); }
    if (hasEndDate) { cols.push("end_date"); vals.push(g.end_date); }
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
  // === ИТОГ ===
  console.log("=== ИТОГОВАЯ СТАТИСТИКА ===");
  const tables = ["users", "games", "servers", "blog_posts", "promo_codes", "giveaways"];
  for (const t of tables) {
    const r = await c.query(`SELECT COUNT(*)::int AS c FROM "${t}"`);
    console.log(`${t}: ${r.rows[0].c}`);
  }
  await c.end();
  console.log("\n✅ SEED COMPLETE");
}
main().catch(e => { console.error("SEED_FATAL:", e.message); process.exit(1); });
