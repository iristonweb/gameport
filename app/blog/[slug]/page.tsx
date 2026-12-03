import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "../../../packages/db/src/client";
import { blogPosts, users } from "../../../packages/db/src/schema";
import { eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import Markdown from "@/components/blog/Markdown";
export const metadata = { title: "Статья - GAMEPORT" };
type Post = { slug: string; title: string; excerpt: string | null; content: string; category: string | null; date: Date; author: string; readTime: number };
const FALLBACK: Record<string, Omit<Post, "date" | "readTime">> = {
  "top-10-dayz-servers-2026": {
    slug: "top-10-dayz-servers-2026",
    title: "Топ-10 серверов DayZ в 2026: где играть прямо сейчас",
    excerpt: "Разобрали лучшие PvE и PvP проекты сезона.",
    category: "подборки",
    author: "Редакция GAMEPORT",
    content: `# Топ-10 серверов DayZ в 2026

DayZ пережил ещё один год обновлений: реворк транспорта, новая система болезней и наконец-то стабильные 60 fps в Ленинградской области на карте. Вместе с экспертами сообщества мы оценили **46 активных проектов** по четырём критериям: честность администрации, экономика, онлайн и скорость реакции поддержки.

## Как мы оцениваем

- Онлайн по данным мониторинга за 30 дней, а не по скриншотам из Discord
- Проверка отзывов: игнорируем накрученные и считаем только подтверждённые аккаунты Steam
- Тест покупок: покупаем VIP на каждом кандидате и замеряем скорость выдачи через RCON

## Топ-3 из списка

**1. ТЕРРИТОРИЯ PvE** — эталонная PvE-площадка: живые торговцы, квестовые линии и вайпы раз в полгода. Средний онлайн 45/60, поддержка отвечает за 15 минут.

**2. РАССВЕТ #1 | X10** — для тех, кто хочет экшена без гринда: умноженный лут, PvP-зоны и еженедельные ивенты. Крупнейший онлайн из PvE/PvP-гибридов.

**3. BLACKOUT Vanilla++** — минимум модов, максимум атмосферы. Хардкорные погодные циклы, без торговцев — только выживание.

## Итог

> Хороший сервер узнаётся не по слотам, а по тому, что происходит в чате в час пик.

Полная таблица с рейтингами — в нашем мониторинге. Данные обновляются каждые 5 минут, так что рейтинг всегда живой, а не «замороженный» на год.`,
  },
  "rust-monthly-guide": {
    slug: "rust-monthly-guide",
    title: "Гайд по месячникам Rust: старт без боли",
    excerpt: "Куда бежать в первый час и когда строить основную базу.",
    category: "гайды",
    author: "Редакция GAMEPORT",
    content: `# Гайд по месячникам Rust: старт без боли

Месячник — самый популярный формат Rust, и самый коварный: у тебя есть ровно один месяц, чтобы дойти от камня до C4. Этот гайд убережёт от типичных ошибок первой недели.

## Первый час

1. Не стройся на спавне — беги 2–3 квадрата к краю карты
2. Добывай **только** дерево и камень, железо — по пути
3. Первым крафтом делай копьё, вторым — спальный мешок

## Первая ночь

Стаггер-база из 2x1 с металлической дверью выживает в 80% случаев. Главное правило первой ночи: **лут внутрь, спать на мешке, дверь закрыта**. Всё остальное — завтра.

## Когда строить основу

Не раньше третьего дня. К этому моменту у тебя будет:
- Стабильный источник скрапа (дорога или караван)
- Соседи, чьи рейд-часы ты уже изучил
- План эвакуации на случай рейда

> Месячник проигрывается не в рейдах, а в решении строить базу слишком рано и слишком заметно.

Проверяй дату вайпа сервера в нашем календаре — вход на второй день после вайпа экономит нервы и серу.`,
  },
  "new-stalker2-servers": {
    slug: "new-stalker2-servers",
    title: "Новые серверы S.T.A.L.K.E.R. 2 после обновления 1.4",
    excerpt: "Что изменилось в сетевой игре и где искать артефакты.",
    category: "новости",
    author: "Редакция GAMEPORT",
    content: `# Новые серверы S.T.A.L.K.E.R. 2 после обновления 1.4

Патч 1.4 принёс сетевой игре то, чего ждали с релиза: выделенные серверы, античит и нормальную систему экипировки. За первые две недели в мониторинг добавилось **17 новых проектов** — разбираем, на что смотреть при выборе.

## Что изменилось

- Выделенные серверы: пинг перестал зависеть от хоста
- Экипировка сохраняется между сессиями
- Аномалии стали опаснее — и полезнее: редкие артефакты падают чаще ночью

## Где играть

Mind Games DM остаётся самым людным режимом, но набирают обороты кооперативные PvE-серверы с модифицированной экономикой. Если вы только вернулись в Зону — начните с PvE: смерть больше не обнуляет инвентарь.

> Следите за календарём вайпов: у STALKER-серверов расписание выходит отдельно от остальных игр.`,
  },
  "giveaway-rules": {
    slug: "giveaway-rules",
    title: "Правила розыгрышей GAMEPORT",
    excerpt: "Как выбираются победители и как быстро приходят призы.",
    category: "правила",
    author: "Команда GAMEPORT",
    content: `# Правила розыгрышей GAMEPORT

Розыгрыши на GAMEPORT бесплатные: для участия достаточно войти через Steam и нажать «Участвовать». Вот как всё устроено.

## Участие

- Один Steam-аккаунт — одно участие в каждом розыгрыше
- Мультиаккаунты блокируются автоматически по связанным идентификаторам
- Участие можно отменить до момента подведения итогов

## Выбор победителя

1. По таймеру розыгрыш закрывается для новых участников
2. Прозрачный рандомайзер выбирает запись из списка участников
3. Seed выборки публикуется вместе с результатом — любой может перепроверить честность

## Получение приза

- Игровые предметы и VIP начисляются на SteamID в течение 24 часов
- Денежные призы — на баланс GAMEPORT, вывод в биллинге
- Если победитель не заявил о себе в течение 14 дней, приз переходит резервному победителю

> Мы никогда не просим пароль от Steam или оплату «для получения приза». Такие сообщения — мошенники.`,
  },
};
async function getPost(slug: string): Promise<Post | null> {
  try {
    const rows = await db
      .select({ p: blogPosts, u: users })
      .from(blogPosts)
      .leftJoin(users, eq(blogPosts.authorId, users.id))
      .where(eq(blogPosts.slug, slug))
      .limit(1);
    if (rows.length === 0) throw new Error("not found");
    const r = rows[0];
    return {
      slug: r.p.slug, title: r.p.title, excerpt: r.p.excerpt, content: r.p.content,
      category: r.p.category, date: r.p.publishedAt ?? r.p.createdAt,
      author: r.u?.name ?? "Редакция GAMEPORT",
      readTime: Math.max(2, Math.round((r.p.content?.length ?? 1000) / 1800)),
    };
  } catch {
    const f = FALLBACK[slug];
    if (!f) return null;
    return { ...f, date: new Date(Date.now() - 10 * 86400000), readTime: Math.max(2, Math.round(f.content.length / 1800)) };
  }
}
export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();
  return (
    <article className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/blog" className="label mb-8 inline-flex items-center gap-2 hover:text-[#0E2A1F]">
        <ArrowLeft className="h-4 w-4" /> Все статьи
      </Link>
      <header className="hairline mb-8 pb-6">
        {post.category && <p className="label mb-3">{post.category}</p>}
        <h1 className="font-display text-4xl font-bold leading-tight md:text-5xl">{post.title}</h1>
        <p className="label mt-4">{post.author} · {post.date.toLocaleDateString("ru-RU")} · {post.readTime} мин чтения</p>
      </header>
      <Markdown content={post.content} />
      <footer className="hairline mt-12 pt-6">
        <p className="label">Понравилось? Свежие материалы — в <Link href="/blog" className="underline">журнале</Link>, а розыгрыши — <Link href="/giveaways" className="underline">здесь</Link>.</p>
      </footer>
    </article>
  );
}
