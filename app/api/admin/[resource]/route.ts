import { NextRequest, NextResponse } from "next/server";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../packages/db/src/client";
import { servers, users, payments, serverVotes, giveaways, giveawayEntries, blogPosts } from "../../../../packages/db/src/schema";
async function requireAdmin() {
  const u = await getSessionUser();
  if (!u) return null;
  const [row] = await db.select({ role: users.role, steamId: users.steamId }).from(users).where(eq(users.id, u.id)).limit(1);
  const adminSteam = process.env.ADMIN_STEAM_ID ?? "";
  const ok = row?.role === "admin" || (!!adminSteam && row?.steamId === adminSteam);
  return ok ? u : null;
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
  if (resource === "servers") return NextResponse.json({ rows: await db.select().from(servers).orderBy(desc(servers.createdAt)).limit(100) });
  if (resource === "users") return NextResponse.json({ rows: await db.select().from(users).orderBy(desc(users.createdAt)).limit(100) });
  if (resource === "payments") return NextResponse.json({ rows: await db.select().from(payments).orderBy(desc(payments.createdAt)).limit(100) });
  if (resource === "votes") return NextResponse.json({ rows: await db.select().from(serverVotes).orderBy(desc(serverVotes.votedAt)).limit(100) });
  if (resource === "giveaways") return NextResponse.json({ rows: await db.select().from(giveaways).orderBy(desc(giveaways.createdAt)).limit(50) });
  if (resource === "blog") return NextResponse.json({ rows: await db.select().from(blogPosts).orderBy(desc(blogPosts.createdAt)).limit(50) });
  return NextResponse.json({ error: "UNKNOWN_RESOURCE" }, { status: 404 });
}
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ resource: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const { resource } = await params;
  const b = await req.json().catch(() => null);
  if (!b?.id) return NextResponse.json({ error: "ID_REQUIRED" }, { status: 400 });
  if (resource === "servers") {
    if (b.action === "vip") await db.update(servers).set({ isVip: true }).where(eq(servers.id, b.id));
    else if (b.action === "unvip") await db.update(servers).set({ isVip: false }).where(eq(servers.id, b.id));
    else if (b.action === "online") await db.update(servers).set({ status: "online" }).where(eq(servers.id, b.id));
    else if (b.action === "offline") await db.update(servers).set({ status: "offline" }).where(eq(servers.id, b.id));
    else return NextResponse.json({ error: "BAD_ACTION" }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  if (resource === "users") {
    const set: Record<string, unknown> = {};
    if (b.role) set.role = b.role;
    if (b.premiumTier) { set.premiumTier = b.premiumTier; set.isPro = b.premiumTier !== "free"; }
    if (typeof b.boosters === "number") set.boosters = b.boosters;
    if (Object.keys(set).length === 0) return NextResponse.json({ error: "NOTHING" }, { status: 400 });
    await db.update(users).set(set as any).where(eq(users.id, b.id));
    return NextResponse.json({ ok: true });
  }
  if (resource === "giveaways" && b.action === "draw") {
    const entries = await db.select({ userId: giveawayEntries.userId }).from(giveawayEntries).where(eq(giveawayEntries.giveawayId, b.id));
    if (entries.length === 0) return NextResponse.json({ error: "NO_ENTRIES" }, { status: 400 });
    const winner = entries[Math.floor(Math.random() * entries.length)].userId;
    await db.update(giveaways).set({ status: "ended" }).where(eq(giveaways.id, b.id));
    return NextResponse.json({ ok: true, winner });
  }
  if (resource === "blog" && b.action === "publish") {
    await db.update(blogPosts).set({ published: true, publishedAt: new Date() }).where(eq(blogPosts.id, b.id));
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
  return NextResponse.json({ ok: true });
}