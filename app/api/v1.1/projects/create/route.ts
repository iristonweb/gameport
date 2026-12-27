import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { notify } from "@/lib/notify";
import { db } from "../../../../../packages/db/src/client";
import { projects } from "../../../../../packages/db/src/schema";

const Body = z.object({
  name: z.string().min(2).max(120),
  slug: z.string().min(2).max(80).regex(/^[a-z0-9][a-z0-9-]*[a-z0-9]$|^[a-z0-9]$/, "Slug must be lowercase alphanumeric with hyphens"),
  description: z.string().max(2000).optional(),
  logo: z.string().max(500000).optional(),
  banner: z.string().max(900000).optional(),
  website: z.string().url().max(300).optional().or(z.literal("")),
  discord: z.string().max(200).optional().or(z.literal("")),
  vk: z.string().max(200).optional().or(z.literal("")),
});

function normalizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("create-project:" + sha256(user.id + ":" + ip), 3, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID", issues: parsed.error.issues }, { status: 400 });
  }

  const raw = parsed.data;
  const slug = normalizeSlug(raw.slug || raw.name);
  if (slug.length < 2) {
    return NextResponse.json({ error: "INVALID_SLUG" }, { status: 400 });
  }

  const dup = await db.select({ id: projects.id }).from(projects).where(eq(projects.slug, slug)).limit(1);
  if (dup[0]) {
    return NextResponse.json({ error: "SLUG_TAKEN", slug }, { status: 409 });
  }

  const values: Record<string, unknown> = {
    slug,
    name: raw.name.trim(),
    description: raw.description?.trim() || null,
    logo: raw.logo || null,
    banner: raw.banner || null,
    website: raw.website || null,
    discord: raw.discord || null,
    vk: raw.vk || null,
    ownerId: user.id,
    isVerified: false,
  };

  try {
    const rows = await db.insert(projects).values(values as any).returning();
    const row = rows[0];
    if (!row) return NextResponse.json({ error: "INSERT_FAILED" }, { status: 500 });

    await notify("\uD83C\uDF1F \u041D\u043E\u0432\u044B\u0439 \u043F\u0440\u043E\u0435\u043A\u0442: " + row.name + " (" + row.slug + ")");

    return NextResponse.json({ ok: true, projectId: row.id, slug: row.slug });
  } catch (e) {
    console.error("[create-project]", e);
    return NextResponse.json({ error: "CREATE_FAILED" }, { status: 500 });
  }
}