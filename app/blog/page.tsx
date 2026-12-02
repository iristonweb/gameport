import Link from "next/link";
import { db } from "../../packages/db/src/client";
import { blogPosts, users } from "../../packages/db/src/schema";
import { eq, desc } from "drizzle-orm";
import { ArrowUpRight, FileText } from "lucide-react";
export const metadata = {
  title: "Блог - GAMEPORT",
  description: "Гайды, новости серверов и разборы обновлений DayZ, Rust, CS2, STALKER 2.",
};
type Post = { slug: string; title: string; excerpt: string | null; category: string | null; date: Date; readTime: number; author: string };
async function getPosts(): Promise<Post[]> {
  try {
    const rows = await db
      .select({ p: blogPosts, u: users })
      .from(blogPosts)
      .leftJoin(users, eq(blogPosts.authorId, users.id))
      .where(eq(blogPosts.published, true))
      .orderBy(desc(blogPosts.publishedAt))
      .limit(20);
    if (rows.length === 0) throw new Error("empty");
    return rows.map((r) => ({
      slug: r.p.slug, title: r.p.title, excerpt: r.p.excerpt,
      category: r.p.category, date: r.p.publishedAt ?? r.p.createdAt,
      readTime: Math.max(2, Math.round((r.p.content?.length ?? 1000) / 1800)),
      author: r.u?.name ?? "Редакция GAMEPORT",
    }));
  } catch {
    return [
      { slug: "top-10-dayz-servers-2026", title: "Топ-10 серверов DayZ в 2026: где играть прямо сейчас", excerpt: "Разобрали лучшие PvE и PvP проекты сезона: экономика, вайпы, комьюнити и честность администрации.", category: "подборки", date: new Date(Date.now() - 5 * 86400000), readTime: 8, author: "Редакция GAMEPORT" },
      { slug: "rust-monthly-guide", title: "Гайд по месячникам Rust: старт без боли", excerpt: "Куда бежать в первый час, как не потерять лут до рейда и когда строить основную базу.", category: "гайды", date: new Date(Date.now() - 12 * 86400000), readTime: 11, author: "Редакция GAMEPORT" },
      { slug: "new-stalker2-servers", title: "Новые серверы S.T.A.L.K.E.R. 2 после обновления 1.4", excerpt: "Что изменилось в сетевой игре, какие проекты открылись и где искать артефакты в компании.", category: "новости", date: new Date(Date.now() - 18 * 86400000), readTime: 6, author: "Редакция GAMEPORT" },
      { slug: "giveaway-rules", title: "Правила розыгрышей GAMEPORT", excerpt: "Как выбираются победители, как быстро приходят призы и что делать, если SteamID занят.", category: "правила", date: new Date(Date.now() - 30 * 86400000), readTime: 4, author: "Команда GAMEPORT" },
    ];
  }
}
export default async function BlogPage() {
  const posts = await getPosts();
  const [featured, ...rest] = posts;
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <div className="hairline mb-10 flex items-end justify-between pb-4">
        <div>
          <p className="label mb-2 flex items-center gap-2"><FileText className="h-4 w-4 text-[#B45309]" /> Журнал / гайды и новости</p>
          <h1 className="font-display text-5xl font-bold md:text-6xl">Блог</h1>
        </div>
        <p className="label hidden md:block">{posts.length} материалов</p>
      </div>
      {featured && (
        <Link href={`/blog/${featured.slug}`} className="card-shadow group mb-8 flex flex-col overflow-hidden rounded-xl border border-[#161A17]/10 bg-white transition-transform hover:-translate-y-0.5 md:flex-row">
          <div className="grid h-48 w-full place-items-center bg-[#0E2A1F] md:h-auto md:w-2/5">
            <span className="font-display text-6xl font-bold text-[#C9F24D]/30">{featured.title.slice(0, 1)}</span>
          </div>
          <div className="flex-1 p-7">
            <div className="flex items-center gap-3">
              <span className="rounded bg-[#C9F24D] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0E2A1F]">главная тема</span>
              {featured.category && <span className="label">{featured.category}</span>}
            </div>
            <h2 className="font-display mt-4 text-3xl font-bold leading-tight md:text-4xl">{featured.title}</h2>
            {featured.excerpt && <p className="mt-3 max-w-2xl text-[#6B7268]">{featured.excerpt}</p>}
            <div className="mt-5 flex items-center justify-between">
              <p className="label">{featured.author} · {featured.readTime} мин чтения</p>
              <ArrowUpRight className="h-5 w-5 text-[#6B7268] transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
            </div>
          </div>
        </Link>
      )}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {rest.map((p) => (
          <Link key={p.slug} href={`/blog/${p.slug}`} className="card-shadow group flex flex-col rounded-lg border border-[#161A17]/10 bg-white p-6 transition-transform hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              {p.category && <span className="label">{p.category}</span>}
              <span className="label">{p.readTime} мин</span>
            </div>
            <h3 className="font-display mt-4 text-2xl font-bold leading-tight">{p.title}</h3>
            {p.excerpt && <p className="mt-2 line-clamp-3 text-sm text-[#6B7268]">{p.excerpt}</p>}
            <div className="mt-auto flex items-center justify-between pt-5">
              <p className="label">{p.date.toLocaleDateString("ru-RU")}</p>
              <ArrowUpRight className="h-4 w-4 text-[#6B7268] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
