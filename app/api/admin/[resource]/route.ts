import { NextRequest, NextResponse } from "next/server";
import { count, desc, eq, ne, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
import { TIERS } from "@/lib/premium";
import { db } from "../../../../packages/db/src/client";
import {
  adminAudit,
  blogPosts,
  giveawayEntries,
  giveaways,
  payments,
  promoCodes,
  serverModeration,
  servers,
  serverVotes,
  tickets,
  users,
} from "../../../../packages/db/src/schema";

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

async function ticketAction(id: string, action: string, response: string | null, adminId: string) {
  if (!id) return bad("ID_REQUIRED");

  if (action === "respond") {
    if (response == null || response.trim() === "") return bad("RESPONSE_REQUIRED");
    await db.update(tickets).set({ response, status: "answered" }).where(eq(tickets.id, id));
    await audit(adminId, "ticket.respond", id, null);
    return NextResponse.json({ ok: true });
  }

  if (action === "close") {
    await db.update(tickets).set({ status: "closed" }).where(eq(tickets.id, id));
    await audit(adminId, "ticket.close", id, null);
    return NextResponse.json({ ok: true });
  }

  return bad("BAD_ACTION");
}

async function moderationAction(id: string, action: string, note: string | null, adminId: string) {
  if (!id) return bad("ID_REQUIRED");
  if (action !== "approve" && action !== "reject") return bad("BAD_ACTION");

  const [mod] = await db.select().from(serverModeration).where(eq(serverModeration.id, id)).limit(1);
  if (!mod) return bad("NOT_FOUND", 404);

  await db.update(serverModeration).set({
    status: action === "approve" ? "approved" : "rejected",
    decidedBy: adminId,
    decidedAt: new Date(),
    note,
  }).where(eq(serverModeration.id, id));

  await audit(adminId, "moderation." + action, id, { serverId: mod.serverId, note });

  if (action === "approve") {
    await db.update(servers).set({ status: "online" }).where(eq(servers.id, mod.serverId));
  } else {
    await db.update(servers).set({ status: "offline" }).where(eq(servers.id, mod.serverId));
  }

  return NextResponse.json({ ok: true });
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ resource: string }> }) {
  const admin = await adminOnly();
  if (!admin) return bad("FORBIDDEN", 403);

  const { resource } = await params;
  const today = new Date().toISOString().slice(0, 10);

  if (resource === "overview") {
    const [srv] = await db.select({ c: count() }).from(servers);
    const [on] = await db.select({ c: count() }).from(servers).where(eq(servers.status, "online"));
    const [usr] = await db.select({ c: count() }).from(users);
    const [prem] = await db.select({ c: count() }).from(users).where(ne(users.premiumTier, "free"));
    const [pay] = await db.select({ c: count() }).from(payments).where(eq(payments.status, "fulfilled"));
    const [rev] = await db.select({
      s: sql<number>`COALESCE(SUM(${payments.amount}), 0)::int`,
    }).from(payments).where(eq(payments.status, "fulfilled"));
    const [votes] = await db.select({ c: count() }).from(serverVotes).where(eq(serverVotes.votedDay, today));

    return NextResponse.json({
      stats: {
        servers: srv?.c ?? 0,
        online: on?.c ?? 0,
        users: usr?.c ?? 0,
        premium: prem?.c ?? 0,
        payments: pay?.c ?? 0,
        revenue: rev?.s ?? 0,
        votesToday: votes?.c ?? 0,
      },
    });
  }

  if (resource === "servers") {
    return NextResponse.json({ rows: await db.select().from(servers).orderBy(desc(servers.createdAt)).limit(200) });
  }

  if (resource === "users") {
    return NextResponse.json({ rows: await db.select().from(users).orderBy(desc(users.createdAt)).limit(200) });
  }

  if (resource === "payments") {
    return NextResponse.json({ rows: await db.select().from(payments).orderBy(desc(payments.createdAt)).limit(200) });
  }

  if (resource === "votes") {
    return NextResponse.json({ rows: await db.select().from(serverVotes).orderBy(desc(serverVotes.votedAt)).limit(200) });
  }

  if (resource === "giveaways") {
    return NextResponse.json({ rows: await db.select().from(giveaways).orderBy(desc(giveaways.createdAt)).limit(200) });
  }

  if (resource === "blog") {
    return NextResponse.json({ rows: await db.select().from(blogPosts).orderBy(desc(blogPosts.createdAt)).limit(200) });
  }

  if (resource === "promo") {
    return NextResponse.json({ rows: await db.select().from(promoCodes).orderBy(desc(promoCodes.createdAt)).limit(200) });
  }

  if (resource === "tickets") {
    return NextResponse.json({ rows: await db.select().from(tickets).orderBy(desc(tickets.createdAt)).limit(200) });
  }

  if (resource === "moderation") {
    const rows = await db.select({
      id: serverModeration.id,
      serverId: serverModeration.serverId,
      submitterId: serverModeration.submitterId,
      status: serverModeration.status,
      note: serverModeration.note,
      createdAt: serverModeration.createdAt,
      serverName: servers.name,
      serverAddress: servers.address,
      serverPort: servers.port,
    }).from(serverModeration)
      .leftJoin(servers, eq(serverModeration.serverId, servers.id))
      .orderBy(desc(serverModeration.createdAt))
      .limit(200);

    return NextResponse.json({ rows });
  }

  if (resource === "audit") {
    return NextResponse.json({ rows: await db.select().from(adminAudit).orderBy(desc(adminAudit.createdAt)).limit(200) });
  }

  return bad("UNKNOWN_RESOURCE", 404);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ resource: string }> }) {
  const admin = await adminOnly();
  if (!admin) return bad("FORBIDDEN", 403);

  const { resource } = await params;
  const b: any = await req.json().catch(() => null);
  if (!b) return bad("BODY_REQUIRED");

  if (resource === "giveaways") {
    if (!b.title || !b.prize) return bad("TITLE_PRIZE_REQUIRED");

    const days = Number(b.days ?? 7);
    const [row] = await db.insert(giveaways).values({
      title: String(b.title),
      prize: String(b.prize),
      startDate: new Date(),
      endDate: new Date(Date.now() + days * 86400000),
      status: "active",
      participants: 0,
    }).returning();

    if (!row) return bad("INSERT_FAILED", 500);

    await audit(admin.id, "giveaway.create", row.id, { title: row.title });
    return NextResponse.json({ ok: true, id: row.id });
  }

  if (resource === "blog") {
    if (!b.title || !b.slug || !b.content) return bad("TITLE_SLUG_CONTENT_REQUIRED");

    const [row] = await db.insert(blogPosts).values({
      title: String(b.title),
      slug: String(b.slug),
      content: String(b.content),
      category: String(b.category ?? "news"),
      excerpt: String(b.excerpt ?? ""),
      coverImage: b.coverImage ? String(b.coverImage) : null,
      published: false,
    }).returning();

    if (!row) return bad("INSERT_FAILED", 500);

    await audit(admin.id, "blog.create", row.id, { title: row.title });
    return NextResponse.json({ ok: true, id: row.id });
  }

  if (resource === "promo") {
    if (!b.code || typeof b.discount !== "number") return bad("CODE_DISCOUNT_REQUIRED");

    const [row] = await db.insert(promoCodes).values({
      code: String(b.code).toUpperCase(),
      discount: Number(b.discount),
      type: String(b.type ?? "percentage"),
      maxUses: typeof b.maxUses === "number" ? b.maxUses : null,
      expiresAt: b.expiresAt ? new Date(String(b.expiresAt)) : null,
      isActive: true,
    }).returning();

    if (!row) return bad("INSERT_FAILED", 500);

    await audit(admin.id, "promo.create", row.id, { code: row.code });
    return NextResponse.json({ ok: true, id: row.id });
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

    await db.update(servers).set(set as any).where(eq(servers.id, String(b.id)));
    await audit(admin.id, "server.update", String(b.id), set);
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

    await db.update(users).set(set as any).where(eq(users.id, String(b.id)));
    await audit(admin.id, "user.update", String(b.id), set);
    return NextResponse.json({ ok: true });
  }

  if (resource === "giveaways" && b.action === "draw") {
    const entries = await db.select({ userId: giveawayEntries.userId })
      .from(giveawayEntries)
      .where(eq(giveawayEntries.giveawayId, String(b.id)));

    if (entries.length === 0) return bad("NO_ENTRIES");

    const idx = Math.floor(Math.random() * entries.length);
    const winner = entries[idx]?.userId;

    if (!winner) return bad("NO_ENTRIES");

    await db.update(giveaways).set({ status: "ended" }).where(eq(giveaways.id, String(b.id)));
    await audit(admin.id, "giveaway.draw", String(b.id), { winner });
    return NextResponse.json({ ok: true, winner });
  }

  if (resource === "blog" && b.action === "publish") {
    await db.update(blogPosts).set({ published: true, publishedAt: new Date() }).where(eq(blogPosts.id, String(b.id)));
    await audit(admin.id, "blog.publish", String(b.id), null);
    return NextResponse.json({ ok: true });
  }

  if (resource === "promo") {
    if (b.action === "activate" || b.action === "deactivate") {
      await db.update(promoCodes).set({ isActive: b.action === "activate" }).where(eq(promoCodes.id, String(b.id)));
      await audit(admin.id, "promo." + String(b.action), String(b.id), null);
      return NextResponse.json({ ok: true });
    }

    if (b.action === "update") {
      const set: Record<string, any> = {};

      if (typeof b.discount === "number") set.discount = b.discount;
      if (typeof b.maxUses === "number") set.maxUses = b.maxUses;
      if (b.expiresAt !== undefined) set.expiresAt = b.expiresAt ? new Date(String(b.expiresAt)) : null;

      if (Object.keys(set).length === 0) return bad("NOTHING_TO_UPDATE");

      await db.update(promoCodes).set(set as any).where(eq(promoCodes.id, String(b.id)));
      await audit(admin.id, "promo.update", String(b.id), set);
      return NextResponse.json({ ok: true });
    }
  }

  if (resource === "tickets") {
    return ticketAction(
      String(b.id),
      String(b.action ?? ""),
      b.response != null ? String(b.response) : null,
      admin.id
    );
  }

  if (resource === "moderation") {
    return moderationAction(
      String(b.id),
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

  return bad("UNKNOWN_RESOURCE", 404);
}