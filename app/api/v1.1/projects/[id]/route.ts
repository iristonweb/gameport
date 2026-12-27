import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, ne } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../../packages/db/src/client";
import { projects } from "../../../../../packages/db/src/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  name: z.string().min(2).max(120).optional(),
  slug: z.string().min(2).max(80).optional(),
  description: z.string().max(2000).optional(),
  logo: z.string().max(500000).optional(),
  banner: z.string().max(900000).optional(),
  website: z.union([z.literal(""), z.string().url().max(300)]).optional(),
  discord: z.string().max(200).optional(),
  vk: z.string().max(200).optional(),
});

function normalizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("edit-project:" + sha256(user.id + ":" + ip), 30, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }

  const { id } = await params;

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID", issues: parsed.error.issues }, { status: 400 });
  }

  const owned = await db
    .select({ id: projects.id, slug: projects.slug })
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.ownerId, user.id)))
    .limit(1);

  if (!owned[0]) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

  const raw = parsed.data;
  const patch: Record<string, unknown> = {};

  if (raw.name !== undefined) patch.name = raw.name.trim();
  if (raw.description !== undefined) patch.description = raw.description.trim() || null;
  if (raw.logo !== undefined) patch.logo = raw.logo.trim() || null;
  if (raw.banner !== undefined) patch.banner = raw.banner.trim() || null;
  if (raw.website !== undefined) patch.website = raw.website.trim() || null;
  if (raw.discord !== undefined) patch.discord = raw.discord.trim() || null;
  if (raw.vk !== undefined) patch.vk = raw.vk.trim() || null;

  let finalSlug = owned[0].slug;
  if (raw.slug !== undefined) {
    const next = normalizeSlug(raw.slug);
    if (next.length < 2) return NextResponse.json({ error: "INVALID_SLUG" }, { status: 400 });
    if (next !== owned[0].slug) {
      const dup = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.slug, next), ne(projects.id, id)))
        .limit(1);
      if (dup[0]) return NextResponse.json({ error: "SLUG_TAKEN", slug: next }, { status: 409 });
    }
    patch.slug = next;
    finalSlug = next;
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ ok: true, projectId: id, slug: finalSlug, unchanged: true });
  }

  try {
    await db
      .update(projects)
      .set(patch as any)
      .where(and(eq(projects.id, id), eq(projects.ownerId, user.id)));

    return NextResponse.json({ ok: true, projectId: id, slug: finalSlug });
  } catch (e) {
    console.error("[edit-project]", e);
    return NextResponse.json({ error: "UPDATE_FAILED" }, { status: 500 });
  }
}
