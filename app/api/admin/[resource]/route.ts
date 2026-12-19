import { NextRequest, NextResponse } from "next/server";
import { count, desc, eq, ne, sql } from "drizzle-orm";
import crypto from "node:crypto";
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
function slugify(value: string) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
async function ticketAction(id: string, action: string, response: string | null, adminId: string) {
  if (!id) return bad("ID_REQUIRED");
  if (action === "respond") {
    if (response == null || response.trim() === "") return bad("RESPONSE_REQUIRED");
    await db.update(tickets).set({ response: response.trim(), status: "answered" } as any).where(eq(tickets.id, id));
    await audit(adminId, "ticket.respond", id, null);
    return NextResponse.json({ ok: true });
  }
  if (action === "close") {
    await db.update(tickets).set({ status: "closed" } as any).where(eq(tickets.id, id));
    await audit(adminId, "ticket.close", id, null);
    return NextResponse.json({ ok: true });
  }
  if (action === "reopen") {
    await db.update(tickets).set({ status: "open" } as any).where(eq(tickets.id, id));
    await audit(adminId, "ticket.reopen", id, null);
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
  } as any).where(eq(serverModeration.id, id));
  await audit(adminId, "moderation." + action, id, { serverId: mod.serverId, note });
  if (action === "approve") {
    await db.update(servers).set({ status: "online" } as any).where(eq(servers.id, mod.serverId));
  } else {
    await db.update(servers).set({ status: "offline" } as any).where(eq(servers.id, mod.serverId));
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
    const [ticketsOpen] = await db.select({ c: count() }).from(tickets).where(ne(tickets.status, "closed"));
    const [modPending] = await db.select({ c: count() }).from(serverModeration).where(eq(serverModeration.status, "pending"));
    return NextResponse.json({
      stats: {
        servers: srv?.c ?? 0,
        online: on?.c ?? 0,
        users: usr?.c ?? 0,
        premium: prem?.c ?? 0,
        payments: pay?.c ?? 0,
        revenue: rev?.s ?? 0,
        votesToday: votes?.c ?? 0,
        ticketsOpen: ticketsOpen?.c ?? 0,
        moderationPending: modPending?.c ?? 0,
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
  if (resource === "projects") {
    const res = await db.execute(sql`
      SELECT
        p.id,
        p.slug,
        p.name,
        p.description,
        p.logo,
        p.website,
        p.discord,
        p.vk,
        p.owner_id AS "ownerId",
        p.is_verified AS "isVerified",
        p.created_at AS "createdAt",
        COUNT(s.id)::int AS "serverCount",
        COUNT(s.id) FILTER (WHERE s.status = 'online')::int AS "onlineCount",
        COALESCE(SUM(s.current_players) FILTER (WHERE NOT s.players_suspect), 0)::int AS players,
        COALESCE(SUM(s.votes), 0)::int AS votes
      FROM projects p
      LEFT JOIN servers s ON s.project_id = p.id
      GROUP BY p.id
      ORDER BY p.created_at DESC
      LIMIT 200
    `);
    return NextResponse.json({ rows: ((res as any).rows ?? res) as any[] });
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
    const days = Math.max(1, Math.min(365, Number(b.days ?? 7)));
    const [row] = await db.insert(giveaways).values({
      title: String(b.title),
      description: b.description ? String(b.description) : null,
      prize: String(b.prize),
      imageUrl: b.imageUrl ? String(b.imageUrl) : null,
      startDate: new Date(),
      endDate: new Date(Date.now() + days * 86400000),
      status: "active",
      participants: 0,
    } as any).returning();
    if (!row) return bad("INSERT_FAILED", 500);
    await audit(admin.id, "giveaway.create", row.id, { title: row.title });
    return NextResponse.json({ ok: true, id: row.id });
  }
  if (resource === "blog") {
    if (!b.title || !b.content) return bad("TITLE_CONTENT_REQUIRED");
    const slug = slugify(String(b.slug || b.title));
    if (!slug) return bad("SLUG_REQUIRED");
    const [row] = await db.insert(blogPosts).values({
      title: String(b.title),
      slug,
      content: String(b.content),
      category: String(b.category ?? "news"),
      excerpt: b.excerpt ? String(b.excerpt) : null,
      coverImage: b.coverImage ? String(b.coverImage) : null,
      tags: Array.isArray(b.tags) ? b.tags : [],
      authorId: admin.id,
      published: false,
    } as any).returning();
    if (!row) return bad("INSERT_FAILED", 500);
    await audit(admin.id, "blog.create", row.id, { title: row.title, slug: row.slug });
    return NextResponse.json({ ok: true, id: row.id });
  }
  if (resource === "promo") {
    if (!b.code || typeof b.discount !== "number") return bad("CODE_DISCOUNT_REQUIRED");
    const code = String(b.code).toUpperCase().trim();
    const discount = Number(b.discount);
    if (!code || discount < 0) return bad("BAD_PROMO");
    const [row] = await db.insert(promoCodes).values({
      code,
      discount,
      type: String(b.type ?? "percentage"),
      maxUses: typeof b.maxUses === "number" && b.maxUses > 0 ? b.maxUses : null,
      currentUses: 0,
      expiresAt: b.expiresAt ? new Date(String(b.expiresAt)) : null,
      isActive: true,
    } as any).returning();
    if (!row) return bad("INSERT_FAILED", 500);
    await audit(admin.id, "promo.create", row.id, { code: row.code });
    return NextResponse.json({ ok: true, id: row.id });
  }
  if (resource === "projects") {
    const name = String(b.name ?? "").trim();
    const slug = slugify(String(b.slug || name));
    if (!name || !slug) return bad("NAME_SLUG_REQUIRED");
    const dupRes = await db.execute(sql`SELECT id FROM projects WHERE slug = ${slug} LIMIT 1`);
    const dup = ((dupRes as any).rows ?? dupRes) as any[];
    if (dup.length > 0) return bad("SLUG_EXISTS", 409);
    const id = crypto.randomUUID();
    await db.execute(sql`
      INSERT INTO projects (
        id, slug, name, description, logo, website, discord, vk, owner_id, is_verified, created_at
      )
      VALUES (
        ${id}::uuid,
        ${slug},
        ${name},
        ${b.description ? String(b.description) : null},
        ${b.logo ? String(b.logo) : null},
        ${b.website ? String(b.website) : null},
        ${b.discord ? String(b.discord) : null},
        ${b.vk ? String(b.vk) : null},
        ${admin.id},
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