import type { MetadataRoute } from "next";
import { db } from "../packages/db/src/client";
import { servers, games, blogPosts } from "../packages/db/src/schema";
import { eq } from "drizzle-orm";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = "https://gameport-brown.vercel.app";
  const statics = ["", "/servers", "/games", "/giveaways", "/blog", "/docs/api", "/offer", "/privacy"].map((p) => ({ url: base + p, lastModified: new Date() }));
  try {
    const [srv, gm, posts] = await Promise.all([
      db.select({ id: servers.id }).from(servers).limit(500),
      db.select({ slug: games.slug }).from(games),
      db.select({ slug: blogPosts.slug }).from(blogPosts).where(eq(blogPosts.published, true)),
    ]);
    return [
      ...statics,
      ...srv.map((s) => ({ url: base + "/servers/" + s.id, lastModified: new Date() })),
      ...gm.map((g) => ({ url: base + "/games/" + g.slug, lastModified: new Date() })),
      ...posts.map((p) => ({ url: base + "/blog/" + p.slug, lastModified: new Date() })),
    ];
  } catch { return statics; }
}