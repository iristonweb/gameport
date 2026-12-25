export const dynamic = "force-dynamic";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, ne } from "drizzle-orm";
import { ArrowLeft, CalendarDays, Clock, Tag, User } from "lucide-react";
import { db } from "../../../packages/db/src/client";
import { blogPosts, users } from "../../../packages/db/src/schema";
import { SanitizedHtml } from "@/components/gameport/SanitizedHtml";
import FadeIn from "@/components/motion/FadeIn";
import BlogShare from "@/components/blog/BlogShare";
type RelatedRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  category: string | null;
  coverImage: string | null;
  publishedAt: Date | null;
};
function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}
function readingMinutes(html: string): number {
  const words = stripHtml(html).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}
function fmtDate(value: Date | string | null | undefined): string {
  if (!value) return "дата уточняется";
  try {
    return new Date(value).toLocaleDateString("ru-RU", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return String(value).slice(0, 10);
  }
}
function normalizeTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((x) => String(x ?? "").trim()).filter(Boolean).slice(0, 8);
}
async function getPost(slug: string) {
  const [post] = await db
    .select({
      id: blogPosts.id,
      slug: blogPosts.slug,
      title: blogPosts.title,
      excerpt: blogPosts.excerpt,
      content: blogPosts.content,
      coverImage: blogPosts.coverImage,
      category: blogPosts.category,
      tags: blogPosts.tags,
      publishedAt: blogPosts.publishedAt,
      createdAt: blogPosts.createdAt,
      authorName: users.name,
      authorImage: users.image,
    })
    .from(blogPosts)
    .leftJoin(users, eq(blogPosts.authorId, users.id))
    .where(and(eq(blogPosts.slug, slug), eq(blogPosts.published, true)))
    .limit(1);
  return post ?? null;
}
async function getRelated(slug: string, category: string | null): Promise<RelatedRow[]> {
  const selected = {
    id: blogPosts.id,
    slug: blogPosts.slug,
    title: blogPosts.title,
    excerpt: blogPosts.excerpt,
    category: blogPosts.category,
    coverImage: blogPosts.coverImage,
    publishedAt: blogPosts.publishedAt,
  };
  if (category) {
    const same = await db
      .select(selected)
      .from(blogPosts)
      .where(and(eq(blogPosts.published, true), ne(blogPosts.slug, slug), eq(blogPosts.category, category)))
      .orderBy(desc(blogPosts.publishedAt))
      .limit(3);
    if (same.length > 0) return same;
  }
  return db
    .select(selected)
    .from(blogPosts)
    .where(and(eq(blogPosts.published, true), ne(blogPosts.slug, slug)))
    .orderBy(desc(blogPosts.publishedAt))
    .limit(3);
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) {
    return {
      title: "Статья не найдена - GAMEPORT",
      description: "Материал удалён, не опубликован или адрес указан неверно.",
    };
  }
  return {
    title: `${post.title} - GAMEPORT`,
    description: post.excerpt ?? stripHtml(post.content).slice(0, 160),
  };
}
export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();
  const related = await getRelated(post.slug, post.category ? String(post.category) : null);
  const minutes = readingMinutes(String(post.content ?? ""));
  const tags = normalizeTags(post.tags);
  const published = post.publishedAt ?? post.createdAt;
  const ld = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: String(post.title ?? ""),
    description: post.excerpt ? String(post.excerpt) : stripHtml(String(post.content ?? "")).slice(0, 180),
    datePublished: published ? new Date(published).toISOString() : undefined,
    articleSection: post.category ? String(post.category) : undefined,
    keywords: tags.length > 0 ? tags.join(", ") : undefined,
    image: post.coverImage ? String(post.coverImage) : undefined,
    author: post.authorName
      ? {
          "@type": "Person",
          name: String(post.authorName),
          image: post.authorImage ? String(post.authorImage) : undefined,
        }
      : undefined,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `/blog/${post.slug}`,
    },
  };
  const ldHtml = JSON.stringify(ld).replace(/</g, "\\u003c");
  return (
    <main className="min-h-screen bg-[#0A0A0B] text-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldHtml }} />
      <div data-blog-article="1" className="mx-auto max-w-[860px] px-4 py-12 sm:px-6">
        <Link
          href="/blog"
          className="label mb-6 inline-flex min-h-[40px] items-center gap-2 text-[#9AA3AF] transition hover:text-[#FF6A00]"
        >
          <ArrowLeft className="h-4 w-4" /> Назад к блогу
        </Link>
        <FadeIn>
          <div className="border-b border-white/10 pb-8">
            <p className="label mb-3 inline-flex items-center gap-1.5 text-[#FF6A00]">
              <Tag className="h-3.5 w-3.5" /> {post.category ? String(post.category) : "GAMEPORT"}
            </p>
            <h1 className="font-display text-4xl font-black leading-tight text-white sm:text-5xl">
              {String(post.title ?? "Без заголовка")}
            </h1>
            <div className="mt-5 flex flex-wrap items-center gap-4 text-sm text-[#9AA3AF]">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4 text-[#9A9186]" />
                {fmtDate(published)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[#9A9186]" />
                {minutes} мин чтения
              </span>
              {post.authorName && (
                <span className="inline-flex items-center gap-2">
                  {post.authorImage ? (
                    <img src={String(post.authorImage)} alt="" className="h-6 w-6 rounded-full object-cover" />
                  ) : (
                    <User className="h-4 w-4 text-[#9A9186]" />
                  )}
                  {String(post.authorName)}
                </span>
              )}
            </div>
          </div>
        </FadeIn>
        {post.coverImage && (
          <FadeIn delay={0.08}>
            <div className="mt-8 overflow-hidden rounded-xl border border-white/10 bg-[#121214]">
              <img
                src={String(post.coverImage)}
                alt=""
                className="aspect-[16/9] w-full object-cover"
                loading="eager"
                decoding="async"
              />
            </div>
          </FadeIn>
        )}
        {tags.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {tags.map((t) => (
              <span
                key={t}
                className="label rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] font-black uppercase tracking-wide text-[#9AA3AF]"
              >
                #{t}
              </span>
            ))}
          </div>
        )}
        <FadeIn delay={0.14}>
          <SanitizedHtml
            html={String(post.content ?? "")}
            className="prose prose-invert prose-lg mt-8 max-w-none text-[#C7CDD6] [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-white [&_h3]:font-display [&_h3]:text-xl [&_h3]:font-bold [&_h3]:text-white [&_a]:text-[#FF6A00] [&_a]:underline hover:[&_a]:text-[#FF8A3D]"
          />
        </FadeIn>
        <BlogShare title={String(post.title ?? "GAMEPORT")} />
        {related.length > 0 && (
          <section className="mt-12 border-t border-white/10 pt-8">
            <h2 className="font-display mb-5 text-2xl font-black text-white">Читайте также</h2>
            <div className="grid gap-4 md:grid-cols-3">
              {related.map((r) => (
                <Link
                  key={r.id}
                  href={`/blog/${r.slug}`}
                  className="lift group flex h-full flex-col overflow-hidden rounded-xl border border-white/10 bg-[#121214]"
                >
                  <div className="relative aspect-[16/9] overflow-hidden bg-[#0F0F12]">
                    {r.coverImage ? (
                      <img
                        src={String(r.coverImage)}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover opacity-70 transition duration-500 group-hover:scale-105 group-hover:opacity-90"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-[#1A1208] via-[#121214] to-[#0A0A0B]" />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <p className="label text-[#FF8A3D]">{r.category ? String(r.category) : "Общее"}</p>
                    <h3 className="font-display text-base font-black leading-snug text-white group-hover:text-[#FF6A00]">
                      {String(r.title ?? "Без заголовка")}
                    </h3>
                    {r.excerpt && (
                      <p className="line-clamp-2 text-xs text-[#9AA3AF]">{String(r.excerpt)}</p>
                    )}
                    <p className="label mt-auto text-[#9A9186]">{fmtDate(r.publishedAt)}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}