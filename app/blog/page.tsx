import { desc, eq } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { blogPosts } from "../../packages/db/src/schema";
import BlogClient, { type BlogCard } from "@/components/blog/BlogClient";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = {
  title: "Блог - GAMEPORT",
  description: "Гайды по выживанию, разборы серверов, новости мониторинга и истории проектов GAMEPORT.",
};
export default async function BlogPage() {
  const posts = await db
    .select({
      id: blogPosts.id,
      slug: blogPosts.slug,
      title: blogPosts.title,
      excerpt: blogPosts.excerpt,
      category: blogPosts.category,
      coverImage: blogPosts.coverImage,
      publishedAt: blogPosts.publishedAt,
    })
    .from(blogPosts)
    .where(eq(blogPosts.published, true))
    .orderBy(desc(blogPosts.publishedAt))
    .limit(50);
  const cards: BlogCard[] = posts.map((p) => ({
    id: String(p.id),
    slug: String(p.slug),
    title: String(p.title ?? "Без заголовка"),
    excerpt: p.excerpt ? String(p.excerpt) : null,
    category: p.category ? String(p.category) : null,
    coverImage: p.coverImage ? String(p.coverImage) : null,
    publishedAt: p.publishedAt ? new Date(p.publishedAt).toISOString() : null,
  }));
  return <BlogClient rows={cards} />;
}