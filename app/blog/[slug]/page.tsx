import { SanitizedHtml } from '../../../components/gameport/SanitizedHtml';
﻿import sanitizeHtml from "sanitize-html";
import { db } from "../../../packages/db/src/client";
import { blogPosts } from "../../../packages/db/src/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import FadeIn from "@/components/motion/FadeIn";
export default async function BlogPost({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [post] = await db.select().from(blogPosts).where(eq(blogPosts.slug, slug)).limit(1);
  if (!post || !post.published) notFound();
  return (
    <div className="mx-auto max-w-[800px] px-6 py-12">
      <Link href="/blog" className="label mb-6 inline-flex items-center gap-2 hover:text-[#FF6A00]"><ArrowLeft className="h-4 w-4" />Назад к блогу</Link>
      <FadeIn><p className="label text-[#FF6A00]">{post.category}</p><h1 className="font-display mt-2 text-4xl font-black text-white md:text-5xl">{post.title}</h1><p className="label mt-4">{new Date(post.publishedAt!).toLocaleDateString("ru-RU", { year: "numeric", month: "long", day: "numeric" })}</p></FadeIn>
      {post.coverImage && <FadeIn delay={0.1}><div className="mt-8 aspect-[16/9] overflow-hidden rounded-lg bg-cover bg-center" style={{ backgroundImage: `url(${post.coverImage})` }} /></FadeIn>}
      <FadeIn delay={0.2}><SanitizedHtml html={sanitizeHtml(String(post.content ?? ""), { allowedTags: ["p","h2","h3","h4","ul","ol","li","strong","em","a","blockquote","pre","code","img","br"], allowedAttributes: { a: ["href"], img: ["src","alt"] }, allowedSchemes: ["https","http"] })} className="prose prose-invert prose-lg mt-8 max-w-none text-[#C7CDD6] [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-white [&_h3]:font-display [&_h3]:text-xl [&_h3]:font-bold [&_h3]:text-white [&_a]:text-[#FF6A00] [&_a]:underline hover:[&_a]:text-[#FF8A3D]" /></FadeIn>
    </div>
  );
}