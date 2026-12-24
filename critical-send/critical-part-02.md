 ${Boolean(b.isVerified)},
        now()
      )
    `);
    await audit(admin.id, "project.create", id, { name, slug });
    return NextResponse.json({ ok: true, id });
  }
  if (resource === "tickets") {
    return ticketAction(
      String(b.id ?? ""),
      String(b.action ?? ""),
      b.response != null ? String(b.response) : null,
      admin.id
    );
  }
  if (resource === "moderation") {
    return moderationAction(
      String(b.id ?? ""),
      String(b.action ?? ""),
      b.note != null ? String(b.note) : null,
      admin.id
    );
  }
  return bad("UNKNOWN_RESOURCE", 404);
}
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ resource: string }> }) {
  const admin = await adminOnly();
  if (!admin) return bad("FORBIDDEN", 403);
  const { resource } = await params;
  const b: any = await req.json().catch(() => null);
  if (!b?.id) return bad("ID_REQUIRED");
  const id = String(b.id);
  if (resource === "servers") {
    const set: Record<string, any> = {};
    if (b.action === "vip") set.isVip = true;
    else if (b.action === "unvip") set.isVip = false;
    else if (b.action === "online") set.status = "online";
    else if (b.action === "offline") set.status = "offline";
    if (typeof b.name === "string") set.name = b.name;
    if (typeof b.address === "string") set.address = b.address;
    if (b.port !== undefined) set.port = Number(b.port);
    if (Object.keys(set).length === 0) return bad("NOTHING_TO_UPDATE");
    await db.update(servers).set(set as any).where(eq(servers.id, id));
    await audit(admin.id, "server.update", id, set);
    return NextResponse.json({ ok: true });
  }
  if (resource === "users") {
    const set: Record<string, any> = {};
    if (b.role) set.role = String(b.role);
    if (b.premiumTier) {
      const tier = String(b.premiumTier);
      const cfg = (TIERS as Record<string, any>)[tier];
      set.premiumTier = tier;
      set.isPro = tier !== "free";
      set.bonusVotes = cfg?.bonusVotes ?? 0;
      set.premiumExpiresAt = b.lifetime
        ? null
        : tier === "free"
          ? null
          : new Date(Date.now() + 30 * 86400000);
    }
    if (typeof b.boosters === "number") set.boosters = b.boosters;
    if (typeof b.autoVote === "boolean") set.autoVote = b.autoVote;
    if (Object.keys(set).length === 0) return bad("NOTHING_TO_UPDATE");
    await db.update(users).set(set as any).where(eq(users.id, id));
    await audit(admin.id, "user.update", id, set);
    return NextResponse.json({ ok: true });
  }
  if (resource === "giveaways" && b.action === "draw") {
    const entries = await db.select({ userId: giveawayEntries.userId })
      .from(giveawayEntries)
      .where(eq(giveawayEntries.giveawayId, id));
    if (entries.length === 0) return bad("NO_ENTRIES");
    const idx = Math.floor(Math.random() * entries.length);
    const winnerId = String(entries[idx]?.userId ?? "");
    const [winnerUser] = await db.select({ name: users.name }).from(users).where(eq(users.id, winnerId)).limit(1);
    await db.update(giveaways).set({
      status: "completed",
      winnerId,
      endDate: new Date(),
    } as any).where(eq(giveaways.id, id));
    await audit(admin.id, "giveaway.draw", id, { winnerId });
    return NextResponse.json({ ok: true, winner: winnerUser?.name ?? winnerId });
  }
  if (resource === "blog") {
    if (b.action === "publish") {
      await db.update(blogPosts).set({ published: true, publishedAt: new Date() } as any).where(eq(blogPosts.id, id));
      await audit(admin.id, "blog.publish", id, null);
      return NextResponse.json({ ok: true });
    }
    if (b.action === "unpublish") {
      await db.update(blogPosts).set({ published: false, publishedAt: null } as any).where(eq(blogPosts.id, id));
      await audit(admin.id, "blog.unpublish", id, null);
      return NextResponse.json({ ok: true });
    }
    const set: Record<string, any> = {};
    if (typeof b.title === "string") set.title = b.title;
    if (typeof b.slug === "string") set.slug = slugify(b.slug);
    if (typeof b.content === "string") set.content = b.content;
    if (typeof b.category === "string") set.category = b.category;
    if (b.excerpt !== undefined) set.excerpt = b.excerpt ? String(b.excerpt) : null;
    if (b.coverImage !== undefined) set.coverImage = b.coverImage ? String(b.coverImage) : null;
    if (Object.keys(set).length === 0) return bad("NOTHING_TO_UPDATE");
    await db.update(blogPosts).set(set as any).where(eq(blogPosts.id, id));
    await audit(admin.id, "blog.update", id, set);
    return NextResponse.json({ ok: true });
  }
  if (resource === "promo") {
    if (b.action === "activate") {
      await db.update(promoCodes).set({ isActive: true } as any).where(eq(promoCodes.id, id));
      await audit(admin.id, "promo.activate", id, null);
      return NextResponse.json({ ok: true });
    }
    if (b.action === "deactivate") {
      await db.update(promoCodes).set({ isActive: false } as any).where(eq(promoCodes.id, id));
      await audit(admin.id, "promo.deactivate", id, null);
      return NextResponse.json({ ok: true });
    }
    const set: Record<string, any> = {};
    if (typeof b.code === "string") set.code = b.code.toUpperCase();
    if (typeof b.discount === "number") set.discount = b.discount;
    if (typeof b.type === "string") set.type = b.type;
    if (b.maxUses !== undefined) set.maxUses = typeof b.maxUses === "number" && b.maxUses > 0 ? b.maxUses : null;
    if (b.expiresAt !== undefined) set.expiresAt = b.expiresAt ? new Date(String(b.expiresAt)) : null;
    if (Object.keys(set).length === 0) return bad("NOTHING_TO_UPDATE");
    await db.update(promoCodes).set(set as any).where(eq(promoCodes.id, id));
    await audit(admin.id, "promo.update", id, set);
    return NextResponse.json({ ok: true });
  }
  if (resource === "projects") {
    let touched = false;
    if (typeof b.name === "string" && b.name.trim()) {
      await db.execute(sql`UPDATE projects SET name = ${b.name.trim()} WHERE id = ${id}::uuid`);
      touched = true;
    }
    if (typeof b.slug === "string" && b.slug.trim()) {
      const nextSlug = slugify(b.slug);
      const dupRes = await db.execute(sql`SELECT id FROM projects WHERE slug = ${nextSlug} AND id <> ${id}::uuid LIMIT 1`);
      const dup = ((dupRes as any).rows ?? dupRes) as any[];
      if (dup.length > 0) return bad("SLUG_EXISTS", 409);
      await db.execute(sql`UPDATE projects SET slug = ${nextSlug} WHERE id = ${id}::uuid`);
      touched = true;
    }
    if (b.description !== undefined) {
      const v = b.description ? String(b.description) : null;
      await db.execute(sql`UPDATE projects SET description = ${v} WHERE id = ${id}::uuid`);
      touched = true;
    }
    if (b.logo !== undefined) {
      const v = b.logo ? String(b.logo) : null;
      await db.execute(sql`UPDATE projects SET logo = ${v} WHERE id = ${id}::uuid`);
      touched = true;
    }
    if (b.website !== undefined) {
      const v = b.website ? String(b.website) : null;
      await db.execute(sql`UPDATE projects SET website = ${v} WHERE id = ${id}::uuid`);
      touched = true;
    }
    if (b.discord !== undefined) {
      const v = b.discord ? String(b.discord) : null;
      await db.execute(sql`UPDATE projects SET discord = ${v} WHERE id = ${id}::uuid`);
      touched = true;
    }
    if (b.vk !== undefined) {
      const v = b.vk ? String(b.vk) : null;
      await db.execute(sql`UPDATE projects SET vk = ${v} WHERE id = ${id}::uuid`);
      touched = true;
    }
    if (b.action === "verify") {
      await db.execute(sql`UPDATE projects SET is_verified = true WHERE id = ${id}::uuid`);
      touched = true;
    }
    if (b.action === "unverify") {
      await db.execute(sql`UPDATE projects SET is_verified = false WHERE id = ${id}::uuid`);
      touched = true;
    }
    if (b.action === "unlink") {
      await db.execute(sql`UPDATE servers SET project_id = NULL WHERE project_id = ${id}::uuid`);
      touched = true;
    }
    if (!touched) return bad("NOTHING_TO_UPDATE");
    await audit(admin.id, "project.update", id, b);
    return NextResponse.json({ ok: true });
  }
  if (resource === "tickets") {
    return ticketAction(
      id,
      String(b.action ?? ""),
      b.response != null ? String(b.response) : null,
      admin.id
    );
  }
  if (resource === "moderation") {
    return moderationAction(
      id,
      String(b.action ?? ""),
      b.note != null ? String(b.note) : null,
      admin.id
    );
  }
  return bad("UNKNOWN_RESOURCE", 404);
}
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ resource: string }> }) {
  const admin = await adminOnly();
  if (!admin) return bad("FORBIDDEN", 403);
  const { resource } = await params;
  const b: any = await req.json().catch(() => null);
  if (!b?.id) return bad("ID_REQUIRED");
  const id = String(b.id);
  if (resource === "servers") {
    await db.delete(servers).where(eq(servers.id, id));
    await audit(admin.id, "server.delete", id, null);
    return NextResponse.json({ ok: true });
  }
  if (resource === "blog") {
    await db.delete(blogPosts).where(eq(blogPosts.id, id));
    await audit(admin.id, "blog.delete", id, null);
    return NextResponse.json({ ok: true });
  }
  if (resource === "promo") {
    await db.delete(promoCodes).where(eq(promoCodes.id, id));
    await audit(admin.id, "promo.delete", id, null);
    return NextResponse.json({ ok: true });
  }
  if (resource === "tickets") {
    await db.delete(tickets).where(eq(tickets.id, id));
    await audit(admin.id, "ticket.delete", id, null);
    return NextResponse.json({ ok: true });
  }
  if (resource === "projects") {
    await db.execute(sql`UPDATE servers SET project_id = NULL WHERE project_id = ${id}::uuid`);
    await db.execute(sql`DELETE FROM projects WHERE id = ${id}::uuid`);
    await audit(admin.id, "project.delete", id, null);
    return NextResponse.json({ ok: true });
  }
  return bad("UNKNOWN_RESOURCE", 404);
}

--- FILE: app/api/admin/audit/route.ts ---
import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
import { db } from "../../../../packages/db/src/client";
import { adminAudit } from "../../../../packages/db/src/schema";
export async function GET() {
  const u = await getSessionUser();
  if (!u || !(await resolveAdmin(u))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const rows = await db.select().from(adminAudit).orderBy(desc(adminAudit.createdAt)).limit(100);
  return NextResponse.json({ rows });
}

--- FILE: app/api/admin/export/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
import { db } from "../../../../packages/db/src/client";
import { servers, users, payments, serverVotes } from "../../../../packages/db/src/schema";
export async function GET(req: NextRequest) {
  const u = await getSessionUser();
  if (!u || !(await resolveAdmin(u))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const resource = req.nextUrl.searchParams.get("resource") ?? "servers";
  const rows: Record<string, unknown>[] =
    resource === "users" ? await db.select().from(users).orderBy(desc(users.createdAt)).limit(1000) :
    resource === "payments" ? await db.select().from(payments).orderBy(desc(payments.createdAt)).limit(1000) :
    resource === "votes" ? await db.select().from(serverVotes).orderBy(desc(serverVotes.votedAt)).limit(1000) :
    await db.select().from(servers).orderBy(desc(servers.createdAt)).limit(1000);
  if (rows.length === 0) return new NextResponse("empty", { headers: { "Content-Type": "text/csv" } });
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
  return new NextResponse(csv, { headers: { "Content-Type": "text/csv", "Content-Disposition": "attachment; filename=" + resource + ".csv" } });
}

--- FILE: app/api/admin/notify-test/route.ts ---
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
import { notify } from "@/lib/notify";
export async function POST() {
  const u = await getSessionUser();
  if (!u || !(await resolveAdmin(u))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  await notify("🔔 GAMEPORT: тестовое уведомление от админ-панели");
  return NextResponse.json({ ok: true });
}

--- FILE: app/api/admin/server-quick/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
import { db } from "../../../../packages/db/src/client";
import { adminAudit, servers } from "../../../../packages/db/src/schema";
async function adminOnly() {
  const u = await getSessionUser();
  if (!u) return null;
  return (await resolveAdmin(u)) ? u : null;
}
async function audit(adminId: string, action: string, target: string | null, detail: unknown) {
  try {
    await db.insert(adminAudit).values({ adminId, action, target, detail: detail as any });
  } catch {}
}
function bad(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}
export async function PATCH(req: NextRequest) {
  const admin = await adminOnly();
  if (!admin) return bad("FORBIDDEN", 403);
  const b: any = await req.json().catch(() => null);
  if (!b?.id) return bad("ID_REQUIRED");
  const set: Record<string, any> = {};
  if (b.action === "vip") set.isVip = true;
  else if (b.action === "unvip") set.isVip = false;
  else if (b.action === "online") set.status = "online";
  else if (b.action === "offline") set.status = "offline";
  if (typeof b.name === "string") set.name = b.name;
  if (typeof b.address === "string") set.address = b.address;
  if (b.port !== undefined) set.port = Number(b.port);
  if (Object.keys(set).length === 0) return bad("NOTHING_TO_UPDATE");
  await db.update(servers).set(set as any).where(eq(servers.id, String(b.id)));
  await audit(admin.id, "server.quick_update", String(b.id), set);
  return NextResponse.json({ ok: true });
}
export async function DELETE(req: NextRequest) {
  const admin = await adminOnly();
  if (!admin) return bad("FORBIDDEN", 403);
  const b: any = await req.json().catch(() => null);
  if (!b?.id) return bad("ID_REQUIRED");
  const id = String(b.id);
  await db.delete(servers).where(eq(servers.id, id));
  await audit(admin.id, "server.quick_delete", id, null);
  return NextResponse.json({ ok: true });
}

--- FILE: app/api/admin/servers/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { and, eq, desc, sql, like, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "../../../../packages/db/src/client";
import { servers } from "../../../../packages/db/src/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(3).max(100),
  gameId: z.string().uuid(),
  address: z.string().min(5),
  port: z.coerce.number().int().min(1).max(65535),
  queryPort: z.coerce.number().int().optional(),
  rconPort: z.coerce.number().int().min(1).max(65535).nullable().optional(),
  rconPassword: z.string().optional(),
  maxPlayers: z.coerce.number().int().min(1),
  isVip: z.boolean().optional(),
  banner: z.string().nullable().optional(),
  logo: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
});
async function mutationAllowed(req: NextRequest): Promise<boolean> {
  const forwarded = req.headers.get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",")[0]?.trim() || "unknown";
  return rateLimit("admin:servers:" + sha256(ip), 60, 60_000);
}
function invalid(error: z.ZodError) {
  return NextResponse.json(
    { error: "INVALID", issues: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
    { status: 400 }
  );
}
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const gameId = url.searchParams.get("gameId") ?? "";
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1) || 1);
  const offset = (page - 1) * 50;
  const filters: SQL[] = [];
  if (gameId) filters.push(eq(servers.gameId, gameId));
  if (q) filters.push(like(servers.name, "%" + q + "%"));
  // Both filters must apply together; the previous code used only filters[0].
  const condition = filters.length > 0 ? and(...filters) : undefined;
  const rows = await db
    .select()
    .from(servers)
    .where(condition)
    .orderBy(desc(servers.createdAt))
    .limit(50)
    .offset(offset);
  const totalRows = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(servers)
    .where(condition);
  return NextResponse.json({ servers: rows, total: totalRows[0]?.c ?? 0, page });
}
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!(await mutationAllowed(req))) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return invalid(parsed.error);
  const [row] = await db
    .insert(servers)
    .values({ ...parsed.data, currentPlayers: 0, votes: 0 })
    .returning();
  return NextResponse.json({ server: row });
}
export async function PUT(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!(await mutationAllowed(req))) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return invalid(parsed.error);
  if (!parsed.data.id) return NextResponse.json({ error: "ID required" }, { status: 400 });
  const { id, ...data } = parsed.data;
  const [row] = await db.update(servers).set(data).where(eq(servers.id, id)).returning();
  return NextResponse.json({ server: row });
}
export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!(await mutationAllowed(req))) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });
  const parsedId = z.string().uuid().safeParse(id);
  if (!parsedId.success) return NextResponse.json({ error: "ID required" }, { status: 400 });
  await db.delete(servers).where(eq(servers.id, parsedId.data));
  return NextResponse.json({ ok: true });
}

--- FILE: app/api/admin/settings/route.ts ---
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const u = await getSessionUser();
  if (!u || !(await resolveAdmin(u))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const has = (k: string) => !!process.env[k];
  return NextResponse.json({
    env: {
      robokassa: has("ROBOKASSA_LOGIN") && has("ROBOKASSA_PASSWORD_1") && has("ROBOKASSA_PASSWORD_2"),
      robokassaTest: process.env.ROBOKASSA_TEST === "1",
      cron: has("CRON_SECRET"),
      telegram: has("TELEGRAM_BOT_TOKEN") && has("TELEGRAM_CHAT_ID"),
      discord: has("DISCORD_WEBHOOK_URL"),
      smtp: has("SMTP_HOST") && has("SMTP_USER") && has("SMTP_PASS"),
      steam: has("AUTH_STEAM_API_KEY"),
      upstash: has("UPSTASH_REDIS_REST_URL") && has("UPSTASH_REDIS_REST_TOKEN"),
      rcon: has("RCON_ENCRYPTION_KEY"),
      worker: has("WORKER_SHARED_SECRET"),
      diag: has("GP_DIAG_SECRET"),
    },
  });
}


--- FILE: app/api/admin/subscriptions/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session-server";
import { resolveAdmin } from "@/lib/admin";
import { db } from "../../../../packages/db/src/client";
import { users, subscriptionHistory } from "../../../../packages/db/src/schema";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const GrantSchema = z.object({
  userId: z.string().min(3).max(64),
  tier: z.enum(["free", "premium", "pro", "max"]),
  duration: z.enum(["1m", "3m", "6m", "1y"]).optional(),
  reason: z.string().max(255).optional(),
});
async function requireAdmin() {
  const session = await getSessionUser();
  if (!session) return null;
  const isAdmin = await resolveAdmin(session);
  return isAdmin ? session : null;
}
export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("admin:subs:" + sha256(admin.id + ":" + ip), 100, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const parsed = GrantSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.issues }, { status: 400 });
  }
  const { userId, tier, duration, reason } = parsed.data;
  // Cannot grant to self
  if (userId === admin.id) {
    return NextResponse.json({ error: "CANNOT_GRANT_SELF" }, { status: 400 });
  }
  const [targetUser] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!targetUser) {
    return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  }
  let expiresAt = null;
  if (tier !== "free" && duration) {
    const days = { "1m": 30, "3m": 90, "6m": 180, "1y": 365 }[duration];
    expiresAt = new Date(Date.now() + days * 86400000);
  }
  await db.update(users).set({
    premiumTier: tier,
    premiumExpiresAt: expiresAt,
    isPro: tier !== "free",
  }).where(eq(users.id, userId));
  await db.insert(subscriptionHistory).values({
    userId,
    action: tier === "free" ? "revoke" : "grant",
    tier,
    duration,
    grantedBy: admin.id,
    reason: reason ?? "Admin action",
  });
  return NextResponse.json({ ok: true, userId, tier, expiresAt });
}
export async function GET(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const userId = req.nextUrl.searchParams.get("userId");
  if (!userId) {
    return NextResponse.json({ error: "USER_ID_REQUIRED" }, { status: 400 });
  }
  const history = await db.select().from(subscriptionHistory)
    .where(eq(subscriptionHistory.userId, userId))
    .orderBy(subscriptionHistory.createdAt)
    .limit(50);
  return NextResponse.json({ history });
}

--- FILE: app/api/admin/upload/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { requireAdmin } from "@/lib/admin-auth";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import {
  buildObjectKey,
  extensionForMime,
  isAllowedSize,
  isFileLike,
  sanitizeKind,
  MAX_UPLOAD_BYTES,
} from "@/lib/security/upload-policy";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const forwarded = req.headers.get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",")[0]?.trim() || "unknown";
  const allowed = await rateLimit("admin:upload:" + sha256(ip), 30, 60_000);
  if (!allowed) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "INVALID_FORM" }, { status: 400 });
  const rawFile = form.get("file");
  const rawKind = form.get("kind");
  if (!isFileLike(rawFile)) return NextResponse.json({ error: "NO_FILE" }, { status: 400 });
  const kind = sanitizeKind(typeof rawKind === "string" ? rawKind : "");
  if (!kind) return NextResponse.json({ error: "INVALID_KIND" }, { status: 400 });
  if (!isAllowedSize(rawFile.size)) {
    return NextResponse.json(
      { error: "INVALID_SIZE", maxBytes: MAX_UPLOAD_BYTES },
      { status: 400 }
    );
  }
  // Extension is derived from the declared MIME allowlist, never from file.name.
  const ext = extensionForMime(rawFile.type);
  if (!ext) {
    return NextResponse.json(
      { error: "UNSUPPORTED_TYPE", allowed: ["image/png", "image/jpeg", "image/webp", "image/gif", "application/zip"] },
      { status: 415 }
    );
  }
  const key = buildObjectKey(kind, ext, Date.now(), randomUUID().replace(/-/g, "").slice(0, 12));
  const blob = await put(key, rawFile, {
    access: "public",
    contentType: rawFile.type,
    addRandomSuffix: false,
  });
  return NextResponse.json({ url: blob.url });
}

--- FILE: packages/db/src/schema/autodonate.ts ---
import { pgTable, text, integer, timestamp, boolean, jsonb, uuid, index, uniqueIndex } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { users, servers } from "./index";
export const serverApiKeys = pgTable("server_api_keys", {
  id: uuid("id").primaryKey().defaultRandom(),
  serverId: uuid("server_id").references(() => servers.id, { onDelete: "cascade" }).notNull(),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  keyHash: text("key_hash").notNull().unique(),
  prefix: text("prefix").notNull(),
  label: text("label").notNull().default("default"),
  scopes: jsonb("scopes").$type<string[]>().default(["payments:read", "products:write"]),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  revokedAt: timestamp("revoked_at"),
}, (t) => ({
  serverIdx: index("srv_api_keys_srv_idx").on(t.serverId),
  userIdx: index("srv_api_keys_user_idx").on(t.userId),
}));
export const paymentProvidersEnum = ["robokassa", "enot", "lava", "manual"] as const;
export type PaymentProvider = typeof paymentProvidersEnum[number];
export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  externalId: text("external_id").notNull().unique(),
  provider: text("provider").notNull(),
  serverId: uuid("server_id").references(() => servers.id),
  userId: text("user_id").references(() => users.id),
  amount: integer("amount").notNull(),
  currency: text("currency").notNull().default("RUB"),
  status: text("status").notNull().default("pending"),
  payerDetails: jsonb("payer_details"),
  rawPayload: jsonb("raw_payload"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  paidAt: timestamp("paid_at"),
  fulfilledAt: timestamp("fulfilled_at"),
}, (t) => ({
  serverIdx: index("payments_srv_idx").on(t.serverId),
  userIdx: index("payments_user_idx").on(t.userId),
  statusIdx: index("payments_status_idx").on(t.status),
}));
export const paymentItems = pgTable("payment_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  paymentId: uuid("payment_id").references(() => payments.id, { onDelete: "cascade" }).notNull(),
  productId: uuid("product_id").notNull(),
  quantity: integer("quantity").notNull().default(1),
  price: integer("price").notNull(),
  rconCommand: text("rcon_command"),
  deliveredAt: timestamp("delivered_at"),
  deliveryAttempts: integer("delivery_attempts").default(0),
  deliveryError: text("delivery_error"),
}, (t) => ({
  paymentIdx: index("pay_items_pay_idx").on(t.paymentId),
}));
export const serverClaims = pgTable("server_claims", {
  id: uuid("id").primaryKey().defaultRandom(),
  serverId: uuid("server_id").references(() => servers.id, { onDelete: "cascade" }).notNull(),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  challengeToken: text("challenge_token").notNull().unique(),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  verifiedAt: timestamp("verified_at"),
}, (t) => ({
  userSrvIdx: uniqueIndex("claims_user_srv_idx").on(t.userId, t.serverId),
}));
export const autodonateRelations1 = relations(serverApiKeys, ({ one }) => ({
  server: one(servers, { fields: [serverApiKeys.serverId], references: [servers.id] }),
  user: one(users, { fields: [serverApiKeys.userId], references: [users.id] }),
}));
export const autodonateRelations2 = relations(payments, ({ one, many }) => ({
  server: one(servers, { fields: [payments.serverId], references: [servers.id] }),
  items: many(paymentItems),
}));
export const autodonateRelations3 = relations(paymentItems, ({ one }) => ({
  payment: one(payments, { fields: [paymentItems.paymentId], references: [payments.id] }),
}));

--- FILE: packages/db/src/schema/index.ts ---
import {
  pgTable, text, timestamp, integer, boolean, jsonb, uuid, date,
  index, uniqueIndex, pgEnum, real, numeric} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { z } from 'zod';
export const gameGenreEnum = pgEnum('game_genre', ['survival','fps','mmo','sandbox','strategy','rpg']);
export const serverStatusEnum = pgEnum('server_status', ['online','offline','maintenance']);
export const orderStatusEnum = pgEnum('order_status', ['pending','paid','fulfilled','cancelled','refunded']);
export const games = pgTable('games', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  coverImage: text('cover_image'),
  genre: gameGenreEnum('genre').notNull(),
  steamAppId: integer('steam_app_id'),
  tags: jsonb('tags').$type<string[]>().default([]),
  isFeatured: boolean('is_featured').default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({ slugIdx: uniqueIndex('games_slug_idx').on(t.slug) }));
export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  logo: text('logo'),
  website: text('website'),
  discord: text('discord'),
  vk: text('vk'),
  ownerId: text('owner_id'),
  isVerified: boolean('is_verified').default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({ slugIdx: uniqueIndex('projects_slug_idx').on(t.slug) }));
export const servers = pgTable('servers', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').references(() => projects.id),
  gameId: uuid('game_id').references(() => games.id).notNull(),
  name: text('name').notNull(),
  address: text('address').notNull(),
  port: integer('port').notNull(),
  queryPort: integer('query_port'),
  rconPort: integer('rcon_port'),
  rconPassword: text('rcon_password'),
  status: serverStatusEnum('status').default('offline'),
  currentPlayers: integer('current_players').default(0),
  maxPlayers: integer('max_players').default(0),
  map: text('map'),
  gameMode: text('game_mode'),
  version: text('version'),
  tags: jsonb('tags').$type<string[]>().default([]),
  isVip: boolean('is_vip').default(false),
  wipeDate: timestamp('wipe_date'),
  nextWipeDate: timestamp('next_wipe_date'),
  description: text('description'),
  logo: text('logo'),
  banner: text('banner'),
  votes: integer('votes').default(0),
  pingMs: integer('ping_ms'),
  activityScore: real('activity_score').default(0),
  playersSuspect: boolean('players_suspect').default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  addrIdx: uniqueIndex('servers_addr_idx').on(t.address, t.port),
  gameIdx: index('servers_game_idx').on(t.gameId),
  statusIdx: index('servers_status_idx').on(t.status),
  vipIdx: index('servers_vip_idx').on(t.isVip),
}));
export const serverStatusSnapshots = pgTable('server_status_snapshots', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: uuid('server_id').references(() => servers.id, { onDelete: 'cascade' }).notNull(),
  players: integer('players').notNull(),
  status: serverStatusEnum('status').notNull(),
  pingMs: integer('ping_ms'),
  timestamp: timestamp('timestamp').defaultNow().notNull(),
}, (t) => ({
  idx: index('snapshots_srv_ts_idx').on(t.serverId, t.timestamp),
}));
export const serverVotes = pgTable('server_votes', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: uuid('server_id').references(() => servers.id, { onDelete: 'cascade' }).notNull(),
  userId: text('user_id'),
  ipHash: text('ip_hash').notNull(),
  votedAt: timestamp('voted_at').defaultNow().notNull(),
  votedDay: date('voted_day').notNull(),
}, (t) => ({
  userIdx: uniqueIndex('votes_user_srv_day_idx').on(t.userId, t.serverId, t.votedDay),
  ipIdx: uniqueIndex('votes_ip_srv_day_idx').on(t.ipHash, t.serverId, t.votedDay),
  lookupIdx: index('votes_srv_ip_time_idx').on(t.serverId, t.ipHash, t.votedAt),
}));
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  name: text('name'),
  email: text('email').unique(),
  emailVerified: timestamp('email_verified'),
  image: text('image'),
  steamId: text('steam_id').unique(),
  vkId: text('vk_id').unique(),
  discordId: text('discord_id').unique(),
  balance: integer('balance').default(0),
  isPro: boolean('is_pro').default(false),
  premiumTier: text('premium_tier').default('free').notNull(),
  premiumExpiresAt: timestamp('premium_expires_at'),
  bonusVotes: integer('bonus_votes').default(0).notNull(),
  boosters: integer('boosters').default(0).notNull(),
  autoVote: boolean('auto_vote').default(false).notNull(),
  role: text('role').default('user').notNull(),
        credits: integer('credits').default(0).notNull(),
        votesToday: integer('votes_today').default(0).notNull(),
        lastVoteAt: timestamp('last_vote_at'),
        voteStreak: integer('vote_streak').default(0).notNull(),
        bonusMultiplier: numeric('bonus_multiplier', { precision: 4, scale: 2 }).default('1.00').notNull(),
        discordLinked: boolean('discord_linked').default(false).notNull(),
        telegramLinked: boolean('telegram_linked').default(false).notNull(),
        telegramId: text('telegram_id'),
        passwordChangedAt: timestamp('password_changed_at'),
        discordUsername: text('discord_username'),
        discordVerifiedAt: timestamp('discord_verified_at'),
        telegramUsername: text('telegram_username'),
        telegramVerifiedAt: timestamp('telegram_verified_at'),
        customImage: text('custom_image'),
  proExpiresAt: timestamp('pro_expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});export const serverBoosts = pgTable('server_boosts', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: uuid('server_id').references(() => servers.id, { onDelete: 'cascade' }).notNull(),
  userId: text('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  startsAt: timestamp('starts_at').defaultNow().notNull(),
  endsAt: timestamp('ends_at').notNull(),
  status: text('status').default('active').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({
  serverIdx: index('server_boosts_server_idx').on(t.serverId),
  userIdx: index('server_boosts_user_idx').on(t.userId),
  statusEndsIdx: index('server_boosts_status_ends_idx').on(t.status, t.endsAt),
}));
export const accounts = pgTable('accounts', {
  userId: text('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  type: text('type').notNull(),
  provider: text('provider').notNull(),
  providerAccountId: text('provider_account_id').notNull(),
  refresh_token: text('refresh_token'),
  access_token: text('access_token'),
  expires_at: integer('expires_at'),
}, (t) => ({ pk: index('accounts_pk').on(t.provider, t.providerAccountId) }));
export const sessions = pgTable('sessions', {
  sessionToken: text('session_token').primaryKey(),
  userId: text('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  expires: timestamp('expires', { mode: 'date' }).notNull(),
});
export const products = pgTable('products', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: uuid('server_id').references(() => servers.id),
  name: text('name').notNull(),
  description: text('description'),
  price: integer('price').notNull(),
  currency: text('currency').default('RUB'),
  category: text('category'),
  image: text('image'),
  isAvailable: boolean('is_available').default(true),
  rconCommand: text('rcon_command'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({ srvIdx: index('products_srv_idx').on(t.serverId) }));
export const orders = pgTable('orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').references(() => users.id).notNull(),
  productId: uuid('product_id').references(() => products.id).notNull(),
  serverId: uuid('server_id').references(() => servers.id),
  status: orderStatusEnum('status').default('pending'),
  amount: integer('amount').notNull(),
  paymentMethod: text('payment_method'),
  paymentId: text('payment_id'),
  rconExecuted: boolean('rcon_executed').default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({ userIdx: index('orders_user_idx').on(t.userId) }));
export const wipes = pgTable('wipes', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: uuid('server_id').references(() => servers.id).notNull(),
  wipeDate: timestamp('wipe_date').notNull(),
  type: text('type').default('full'),
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
export const reviews = pgTable("reviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  serverId: uuid("server_id").references(() => servers.id, { onDelete: "cascade" }).notNull(),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => ({
  srvUserIdx: uniqueIndex("reviews_srv_user_idx").on(t.serverId, t.userId),
}));
export const referrals = pgTable("referrals", {
  id: uuid("id").primaryKey().defaultRandom(),
  referrerId: text("referrer_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  referredId: text("referred_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  code: text("code").notNull().unique(),
  reward: integer("reward").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => ({
  codeIdx: uniqueIndex("referrals_code_idx").on(t.code),
}));
export const giveaways = pgTable('giveaways', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  description: text('description'),
  prize: text('prize').notNull(),
  imageUrl: text('image_url'),
  startDate: timestamp('start_date').notNull(),
  endDate: timestamp('end_date').notNull(),
  winnerId: text('winner_id').references(() => users.id),
  status: text('status').default('active'),
  participants: integer('participants').default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
export const giveawayEntries = pgTable('giveaway_entries', {
  id: uuid('id').primaryKey().defaultRandom(),
  giveawayId: uuid('giveaway_id').references(() => giveaways.id, { onDelete: 'cascade' }).notNull(),
  userId: text('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({
  uniq: uniqueIndex('giveaway_entries_gw_user_idx').on(t.giveawayId, t.userId),
}));
export const promoCodes = pgTable('promo_codes', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: text('code').notNull().unique(),
  discount: integer('discount').notNull(),
  type: text('type').default('percentage'),
  maxUses: integer('max_uses'),
  currentUses: integer('current_uses').default(0),
  expiresAt: timestamp('expires_at'),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
export { serverApiKeys, payments, paymentItems, serverClaims } from './autodonate';
export const blogPosts = pgTable('blog_posts', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  excerpt: text('excerpt'),
  content: text('content').notNull(),
  coverImage: text('cover_image'),
  authorId: text('author_id').references(() => users.id),
  category: text('category'),
  tags: jsonb('tags').$type<string[]>().default([]),
  published: boolean('published').default(false),
  publishedAt: timestamp('published_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
export const tickets = pgTable('tickets', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').references(() => users.id).notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  status: text('status').default('open'),
  priority: text('priority').default('normal'),
  response: text('response'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
export const apiKeys = pgTable('api_keys', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').references(() => users.id).notNull(),
  key: text('key').notNull().unique(),
  name: text('name').notNull(),
  permissions: jsonb('permissions').$type<string[]>().default([]),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id'),
  action: text('action').notNull(),
  entity: text('entity').notNull(),
  entityId: text('entity_id'),
  details: jsonb('details'),
  ipAddress: text('ip_address'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
// Relations
export const gamesRelations = relations(games, ({ many }) => ({ servers: many(servers) }));
export const projectsRelations = relations(projects, ({ many }) => ({ servers: many(servers) }));
export const serversRelations = relations(servers, ({ one, many }) => ({
  game: one(games, { fields: [servers.gameId], references: [games.id] }),
  project: one(projects, { fields: [servers.projectId], references: [projects.id] }),
  snapshots: many(serverStatusSnapshots),
  votes: many(serverVotes),
  products: many(products),
}));
export const usersRelations = relations(users, ({ many }) => ({
  accounts: many(accounts),
  sessions: many(sessions),
  orders: many(orders),
  tickets: many(tickets),
  apiKeys: many(apiKeys),
}));
// Zod validation
export const createServerSchema = z.object({
  name: z.string().min(3).max(100),
  address: z.string().regex(/^(\d{1,3}\.){3}\d{1,3}$/, "Invalid IP"),
  port: z.number().int().min(1).max(65535),
  gameId: z.string().uuid(),
});
export const voteSchema = z.object({ serverId: z.string().uuid() });
export const adminAudit = pgTable('admin_audit', {
  id: uuid('id').primaryKey().defaultRandom(),
  adminId: text('admin_id').notNull(),
  action: text('action').notNull(),
  target: text('target'),
  detail: jsonb('detail'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({
  adminIdx: index('admin_audit_admin_idx').on(t.adminId),
  createdIdx: index('admin_audit_created_idx').on(t.createdAt),
}));export const serverModeration = pgTable('server_moderation', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: uuid('server_id').references(() => servers.id, { onDelete: 'cascade' }).notNull().unique(),
  submitterId: text('submitter_id').references(() => users.id).notNull(),
  status: text('status').default('pending').notNull(),
  note: text('note'),
  decidedBy: text('decided_by'),
  decidedAt: timestamp('decided_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({
  statusIdx: index('server_mod_status_idx').on(t.status),
  submitterIdx: index('server_mod_submitter_idx').on(t.submitterId),
}));export const localAccounts = pgTable('local_accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull().unique(),
  email: text('email').notNull().unique(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  emailVerifiedAt: timestamp('email_verified_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({
  emailIdx: index('local_accounts_email_idx').on(t.email),
  usernameIdx: index('local_accounts_username_idx').on(t.username),
}));
export const socialBonusGrants = pgTable(
  "social_bonus_grants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    rewardType: text("reward_type").notNull().default("bonus_votes"),
    amount: integer("amount").notNull().default(1),
    periodStart: timestamp("period_start").notNull(),
    periodEnd: timestamp("period_end").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("social_bonus_grants_idempotency_key_idx").on(t.idempotencyKey)]
);// ─── VOTE ECONOMY TABLES ───────────────────────────────────────────
export const voteHistory = pgTable('vote_history', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    serverId: uuid('server_id').notNull().references(() => servers.id, { onDelete: 'cascade' }),
    creditsEarned: integer('credits_earned').notNull(),
    multiplierApplied: numeric('multiplier_applied', { precision: 4, scale: 2 }).notNull(),
    source: text('source').default('manual').notNull(), // manual | autovote | premium
    votedAt: timestamp('voted_at').defaultNow().notNull(),
}, (t) => [
    index('vote_history_user_idx').on(t.userId),
    index('vote_history_server_idx').on(t.serverId),
    index('vote_history_time_idx').on(t.votedAt),
    uniqueIndex('vote_history_unique_vote').on(t.userId, t.serverId, t.votedAt),
]);
export const transactions = pgTable('transactions', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(), // credit | debit | refund | admin_adjust
    amount: integer('amount').notNull(),
    balanceAfter: integer('balance_after').notNull(),
    reason: text('reason').notNull(),
    referenceId: uuid('reference_id'), // order_id or vote_id
    serverId: uuid('server_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
    index('transactions_user_idx').on(t.userId),
    index('transactions_type_idx').on(t.type),
    index('transactions_time_idx').on(t.createdAt),
]);
export const shopProducts = pgTable('shop_products', {
    id: uuid('id').defaultRandom().primaryKey(),
    serverId: uuid('server_id').notNull().references(() => servers.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description'),
    category: text('category').notNull().default('item'), // vip | resource | service | cosmetic | bundle
    priceCredits: integer('price_credits').notNull(),
    priceRub: integer('price_rub'), // optional fiat price
    rconCommand: text('rcon_command'), // template: give vip {steamId} 30
    rconDelayMs: integer('rcon_delay_ms').default(500).notNull(),
    stock: integer('stock'), // null = unlimited
    maxPerUser: integer('max_per_user'), // null = unlimited
    image: text('image'),
    isActive: boolean('is_active').default(true).notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => [
    index('shop_products_server_idx').on(t.serverId),
    index('shop_products_category_idx').on(t.category),
    index('shop_products_active_idx').on(t.isActive),
]);
export const shopOrders = pgTable('shop_orders', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    serverId: uuid('server_id').notNull().references(() => servers.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').notNull().references(() => shopProducts.id, { onDelete: 'restrict' }),
    quantity: integer('quantity').default(1).notNull(),
    totalCredits: integer('total_credits').notNull(),
    totalRub: integer('total_rub'),
    paymentMethod: text('payment_method').default('credits').notNull(), // credits | rub | mixed
    status: text('status').default('pending').notNull(), // pending | processing | delivered | failed | refunded
    rconOutput: text('rcon_output'),
    errorMessage: text('error_message'),
    deliveredAt: timestamp('delivered_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => [
    index('shop_orders_user_idx').on(t.userId),
    index('shop_orders_server_idx').on(t.serverId),
    index('shop_orders_status_idx').on(t.status),
    index('shop_orders_time_idx').on(t.createdAt),
]);
export const subscriptionHistory = pgTable('subscription_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().references(() => users.id),
  action: text('action').notNull(), // grant, extend, revoke
  tier: text('tier').notNull(), // free, premium, pro, max
  duration: text('duration'), // 1m, 3m, 6m, 1y, or null for revoke
  grantedBy: text('granted_by').references(() => users.id),
  reason: text('reason'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

--- FILE: packages/worker/src/gamedig.d.ts ---
// gamedig v5 ships NO TypeScript types and there is no @types/gamedig.
// This ambient declaration matches the real v5 API (named export GameDig).
declare module "gamedig" {
  export interface QueryOptions {
    type: string;
    host: string;
    port?: number;
    givenPortOnly?: boolean;
    maxRetries?: number;
    socketTimeout?: number;
    attemptTimeout?: number;
    requestRules?: boolean | string[];
    requestPlayers?: boolean;
    debug?: boolean;
  }
  export interface Player { name: string; raw?: Record<string, unknown> }
  export interface QueryResult {
    name: string;
    map: string;
    password: boolean;
    numplayers: number;
    maxplayers: number;
    players: Player[];
    bots: Player[];
    connect: string;
    ping?: number;
    queryPort?: number;
    raw: Record<string, unknown>;
  }
  export class GameDig {
    static query(options: QueryOptions): Promise<QueryResult>;
  }
}

--- FILE: packages/worker/src/index.ts ---
/**
 * GAMEPORT Worker - real A2S polling via gamedig v5 + snapshot history.
 * Separate process (VPS / local dev). NEVER runs on Vercel (UDP impossible there).
 * Run: pnpm worker   |   Env: DATABASE_URL or DIRECT_URL, WORKER_POLL_MS (default 300000)
 */
import { GameDig } from "gamedig";
import { eq, lt, sql } from "drizzle-orm";
import pLimit from "p-limit";
import { isIP } from "node:net";
import { resolve4 } from "node:dns/promises";
import ipaddr from "ipaddr.js";
import { db, pool } from "../../db/src/node-client";
import * as schema from "../../db/src/schema";
const POLL_MS = Number(process.env.WORKER_POLL_MS ?? 300_000);
const CONCURRENCY = Number(process.env.WORKER_CONCURRENCY ?? 10);
const RETENTION_DAYS = 30;
type GdType = Parameters<typeof GameDig.query>[0]["type"];
const GAMEDIG_TYPE: Record<string, GdType | null> = {
  dayz: "dayz", rust: "rust", cs2: "cs2", "7dtd": "7d2d",
  ark: "arkse", "project-zomboid": "projectzomboid", squad: "squad",
  stalker2: null, // no public A2S; status comes via push-heartbeat (API v1.1, Patch 2+)
};
async function resolvePublicIp(host: string): Promise<string> {
  const candidates = isIP(host) ? [host] : await resolve4(host);
  for (const ip of candidates) if (ipaddr.parse(ip).range() === "unicast") return ip;
  throw new Error(`SSRF_BLOCKED:${host}`);
}
type ServerRow = typeof schema.servers.$inferSelect;
async function pollServer(server: ServerRow, gameSlug: string | null) {
  const type = gameSlug ? GAMEDIG_TYPE[gameSlug] ?? null : null;
  if (!type) { console.log(`[worker] skip ${server.name}: unsupported protocol (${gameSlug})`); return; }
  let ip: string;
  try { ip = await resolvePublicIp(server.address); }
  catch { console.log(`[worker] skip ${server.name}: blocked/unresolvable address`); return; }
  const t0 = performance.now();
  try {
    const state = await GameDig.query({
      type, host: ip, port: server.queryPort ?? server.port,
      givenPortOnly: server.queryPort != null,
      maxRetries: 0, socketTimeout: 3000, attemptTimeout: 6000,
    });
    const players = Number(state.numplayers) || 0;
    const maxPlayers = Number(state.maxplayers) || server.maxPlayers || 0;
    const pingMs = Math.round(state.ping ?? performance.now() - t0);
    const queryPort = state.queryPort ?? server.queryPort ?? null;
    await db.update(schema.servers).set({
      status: "online", currentPlayers: players, maxPlayers,
      map: state.map ?? server.map, pingMs, queryPort,
      updatedAt: new Date(),
    }).where(eq(schema.servers.id, server.id));
    await db.insert(schema.serverStatusSnapshots).values({
      serverId: server.id, players, status: "online", pingMs,
    });
  } catch {
    await db.update(schema.servers).set({ status: "offline", currentPlayers: 0, pingMs: null, updatedAt: new Date() })
      .where(eq(schema.servers.id, server.id));
    await db.insert(schema.serverStatusSnapshots).values({ serverId: server.id, players: 0, status: "offline", pingMs: null });
  }
}
async function tick() {
  const rows = await db.select({ s: schema.servers, g: schema.games })
    .from(