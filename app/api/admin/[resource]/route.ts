import { NextRequest, NextResponse } from "next/server";
import { count, desc, eq, gte, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
import { TIERS, type TierId } from "@/lib/premium";
import { db } from "../../../../packages/db/src/client";
import { servers, users, payments, serverVotes, giveaways, giveawayEntries, blogPosts, adminAudit } from "../../../../packages/db/src/schema";
async function requireAdmin() {
  const u = await getSessionUser();
  if (!u) return null;
  return (await resolveAdmin(u)) ? u : null;
}
async function log(adminId: string, action: string, target: string | null, detail: unknown) {
  try { await db.insert(adminAudit).values({ adminId, action, target, detail: detail as object }); } catch {}
}
export async function GET(req: NextRequest, { params }: { params: Promise<{ resource: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const { resource } = await params;
  const today = new Date().toISOString().slice(0, 10);
  if (resource === "overview") {
    const [srv, on, usr, prem, pay, rev, votes] = await Promise.all([
      db.select({ c: count() }).from(servers),
      db.select({ c: count() }).from(servers).where(eq(servers.status, "online")),
      db.select({ c: count() }).from(users),
      db.select({ c: count() }).from(users).where(gte(users.premiumExpiresAt, new Date())),
      db.select({ c: count() }).from(payments).where(eq(payments.status, "fulfilled")),
      db.select({ s: sql<number>`COALESCE(SUM(${payments.amount}),0)::int` }).from(payments).where(eq(payments.status, "fulfilled")),
      db.select({ c: count() }).from(serverVotes).where(eq(serverVotes.votedDay, today)),
    ]);
    return NextResponse.json({ stats: { servers: srv[0].c, online: on[0].c, users: usr[0].c, premium: prem[0].c, payments: pay[0].c, revenue: rev[0].s, votesToday: votes[0].c } });
  }
  if (resource === "servers") return NextResponse.json({ rows: await db.select().from(servers).orderBy(desc(servers.createdAt)).limit(200) });
  if (resource === "users") return NextResponse.json({ rows: await db.select().from(users).orderBy(desc(users.createdAt)).limit(200) });
  if (resource === "payments") return NextResponse.json({ rows: await db.select().from(payments).orderBy(desc(payments.createdAt)).limit(200) });
  if (resource === "votes") return NextResponse.json({ rows: await db.select().from(serverVotes).orderBy(desc(serverVotes.votedAt)).limit(200) });
  if (resource === "giveaways") return NextResponse.json({ rows: await db.select().from(giveaways).orderBy(desc(giveaways.createdAt)).limit(100) });
  if (resource === "blog") return NextResponse.json({ rows: await db.select().from(blogPosts).orderBy(desc(blogPosts.createdAt)).limit(100) });
  return NextResponse.json({ error: "UNKNOWN_RESOURCE" }, { status: 404 });
}
export async function POST(req: NextRequest, { params }: { params: Promise<{ resource: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const { resource } = await params;
  const b = await req.json().catch(() => null);
  if (resource === "giveaways") {
    if (!b?.title || !b?.prize) return NextResponse.json({ error: "TITLE_PRIZE_REQUIRED" }, { status: 400 });
    const days = Number(b.days ?? 7);
    const [row] = await db.insert(giveaways).values({ title: b.title, prize: b.prize, startDate: new Date(), endDate: new Date(Date.now() + days * 86400000), status: "active", participants: 0 }).returning();
    await log(admin.id, "giveaway.create", row.id, b);
    return NextResponse.json({ ok: true, id: row.id });
  }
  if (resource === "blog") {
    if (!b?.title || !b?.slug || !b?.content) return NextResponse.json({ error: "TITLE_SLUG_CONTENT_REQUIRED" }, { status: 400 });
    const [row] = await db.insert(blogPosts).values({ title: b.title, slug: b.slug, content: b.content, category: b.category ?? "news", excerpt: b.excerpt ?? "", coverImage: b.coverImage ?? null, published: false }).returning();
    await log(admin.id, "blog.create", row.id, { title: b.title });
    return NextResponse.json({ ok: true, id: row.id });
  }
  return NextResponse.json({ error: "UNKNOWN_RESOURCE" }, { status: 404 });
}
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ resource: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const { resource } = await params;
  const b = await req.json().catch(() => null);
  if (!b?.id) return NextResponse.json({ error: "ID_REQUIRED" }, { status: 400 });
  if (resource === "servers") {
    const set: Record<string, unknown> = {};
    if (b.action === "vip") set.isVip = true;
    else if (b.action === "unvip") set.isVip = false;
    else if (b.action === "online") set.status = "online";
    else if (b.action === "offline") set.status = "offline";
    if (typeof b.name === "string") set.name = b.name;
    if (typeof b.address === "string") set.address = b.address;
    if (typeof b.port === "number") set.port = b.port;
    if (Object.keys(set).length === 0) return NextResponse.json({ error: "NOTHING" }, { status: 400 });
    await db.update(servers).set(set as any).where(eq(servers.id, b.id));
    await log(admin.id, "server.update", b.id, set);
    return NextResponse.json({ ok: true });
  }
  if (resource === "users") {
    const set: Record<string, unknown> = {};
    if (b.role) set.role = b.role;
    if (b.premiumTier) {
      const t = b.premiumTier as TierId;
      set.premiumTier = t;
      set.isPro = t !== "free";
      set.bonusVotes = TIERS[t]?.bonusVotes ?? 0;
      set.premiumExpiresAt = b.lifetime ? null : (t === "free" ? null : new Date(Date.now() + 30 * 86400000));
    }
    if (typeof b.boosters === "number") set.boosters = b.boosters;
    if (typeof b.autoVote === "boolean") set.autoVote = b.autoVote;
    if (Object.keys(set).length === 0) return NextResponse.json({ error: "NOTHING" }, { status: 400 });
    await db.update(users).set(set as any).where(eq(users.id, b.id));
    await log(admin.id, "user.update", b.id, set);
    return NextResponse.json({ ok: true });
  }
  if (resource === "giveaways" && b.action === "draw") {
    const entries = await db.select({ userId: giveawayEntries.userId }).from(giveawayEntries).where(eq(giveawayEntries.giveawayId, b.id));
    if (entries.length === 0) return NextResponse.json({ error: "NO_ENTRIES" }, { status: 400 });
    const winner = entries[Math.floor(Math.random() * entries.length)].userId;
    await db.update(giveaways).set({ status: "ended" }).where(eq(giveaways.id, b.id));
    await log(admin.id, "giveaway.draw", b.id, { winner });
    return NextResponse.json({ ok: true, winner });
  }
  if (resource === "blog" && b.action === "publish") {
    await db.update(blogPosts).set({ published: true, publishedAt: new Date() }).where(eq(blogPosts.id, b.id));
    await log(admin.id, "blog.publish", b.id, null);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "UNKNOWN_RESOURCE" }, { status: 404 });
}
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ resource: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const { resource } = await params;
  const b = await req.json().catch(() => null);
  if (!b?.id) return NextResponse.json({ error: "ID_REQUIRED" }, { status: 400 });
  if (resource === "servers") await db.delete(servers).where(eq(servers.id, b.id));
  else if (resource === "blog") await db.delete(blogPosts).where(eq(blogPosts.id, b.id));
  else return NextResponse.json({ error: "UNKNOWN_RESOURCE" }, { status: 404 });
  await log(admin.id, resource + ".delete", b.id, null);
  return NextResponse.json({ ok: true });
}