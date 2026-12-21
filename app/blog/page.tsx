import { db } from "../../packages/db/src/client";
import { blogPosts } from "../../packages/db/src/schema";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import FadeIn from "@/components/motion/FadeIn";
export const dynamic = "force-dynamic";
export const metadata = { title: "Блог - GAMEPORT" };
export default async function BlogPage() {
  const posts = await db.select().from(blogPosts).where(eq(blogPosts.published, true)).orderBy(desc(blogPosts.publishedAt)).limit(20);
  return (
    <div className="mx-auto max-w-[1200px] px-6 py-12">
      <FadeIn><p className="label mb-2">Сообщество</p><h1 className="font-display text-5xl font-black text-white">Блог</h1><p className="mt-3 text-[#9AA3AF]">Гайды, новости, истории успеха серверов</p></FadeIn>
      <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {posts.map((p, i) => (
          <FadeIn key={p.id} delay={i * 0.1}>
            <Link href={`/blog/${p.slug}`} className="group lift relative block overflow-hidden rounded-lg border border-white/10 bg-[#121214]">
              {p.coverImage && <div className="aspect-[16/9] bg-cover bg-center" style={{ backgroundImage: `url(${p.coverImage})` }} />}
              <div className="p-5"><p className="label text-[#FF6A00]">{p.category}</p><h2 className="font-display mt-2 text-xl font-bold text-white group-hover:text-[#FF6A00]">{p.title}</h2><p className="mt-2 line-clamp-2 text-sm text-[#9AA3AF]">{p.excerpt}</p><p className="label mt-4">{new Date(p.publishedAt!).toLocaleDateString("ru-RU")}</p></div>
              <ArrowUpRight className="absolute right-4 top-4 h-5 w-5 text-white/50 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
            </Link>
          </FadeIn>
        ))}
      </div>
      {posts.length === 0 && <div className="mt-10 rounded-lg border border-dashed border-white/20 p-16 text-center"><p className="font-display text-2xl text-white">Пока нет статей</p><p className="label mt-2">Первый пост скоро появится</p></div>}
    </div>
  );
}
