# GAMEPORT Route Audit (source of flagged routes)

Generated: 2026-12-16T20:08:40.515Z

## app/api/admin/notify-test/route.ts

Flags: MUTATION_NO_RATE_LIMIT MUTATION_NO_ZOD

```ts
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
```

## app/api/admin/servers/route.ts

Flags: MUTATION_NO_RATE_LIMIT

```ts
import { NextRequest, NextResponse } from "next/server";
import { eq, desc, sql, like } from "drizzle-orm";
import { db } from "../../../../packages/db/src/client";
import { servers } from "../../../../packages/db/src/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { z } from "zod";
const schema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(3).max(100),
  gameId: z.string().uuid(),
  address: z.string().min(5),
  port: z.coerce.number().int().min(1).max(65535),
  queryPort: z.coerce.number().int().optional(),
  rconPassword: z.string().optional(),
  maxPlayers: z.coerce.number().int().min(1),
  isVip: z.boolean().optional(),
  banner: z.string().nullable().optional(),
  logo: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
});
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const gameId = url.searchParams.get("gameId") ?? "";
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
  const offset = (page - 1) * 50;
  const where = [];
  if (gameId) where.push(eq(servers.gameId, gameId));
  if (q) where.push(like(servers.name, `%${q}%`));
  const rows = await db.select().from(servers)
    .where(where.length ? where[0] : undefined)
    .orderBy(desc(servers.createdAt))
    .limit(50).offset(offset);
  const total = await db.select({ c: sql`count(*)::int` }).from(servers);
  return NextResponse.json({ servers: rows, total: total[0]?.c ?? 0, page });
}
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const body = schema.parse(await req.json());
  const [row] = await db.insert(servers).values({ ...body, currentPlayers: 0, votes: 0 }).returning();
  return NextResponse.json({ server: row });
}
export async function PUT(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const body = schema.parse(await req.json());
  if (!body.id) return NextResponse.json({ error: "ID required" }, { status: 400 });
  const { id, ...data } = body;
  const [row] = await db.update(servers).set(data).where(eq(servers.id, id)).returning();
  return NextResponse.json({ server: row });
}
export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });
  await db.delete(servers).where(eq(servers.id, id));
  return NextResponse.json({ ok: true });
}
```

## app/api/admin/upload/route.ts

Flags: MUTATION_NO_RATE_LIMIT MUTATION_NO_ZOD

```ts
import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { requireAdmin } from "@/lib/admin-auth";
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const form = await req.formData();
  const file = form.get("file") as File;
  const kind = form.get("kind") as string;
  if (!file) return NextResponse.json({ error: "No file" }, { status: 400 });
  if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: "Too large" }, { status: 400 });
  const filename = `${kind}-${Date.now()}.${file.name.split(".").pop()}`;
  const blob = await put(filename, file, { access: "public" });
  return NextResponse.json({ url: blob.url });
}
```

## app/api/admin/[resource]/route.ts

Flags: MUTATION_NO_RATE_LIMIT MUTATION_NO_ZOD

```ts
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

... truncated ...
```

## app/api/auth/discord/callback/route.ts

Flags: MUTATION_NO_RATE_LIMIT MUTATION_NO_ZOD

```ts
import { NextRequest, NextResponse } from "next/server";
import * as impl from "./route.impl";
import { isDiscordConfigured } from "@/lib/security/oauth-env";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// GAMEPORT-OAUTH-WRAPPER-v1
type RouteHandler = (req: NextRequest) => Promise<Response> | Response;
const handlers = impl as unknown as { GET?: RouteHandler; POST?: RouteHandler };
function unavailable(req: NextRequest): NextResponse {
  const url = new URL("/login?error=discord_unavailable", req.nextUrl.origin);
  return NextResponse.redirect(url, 307);
}
export async function GET(req: NextRequest): Promise<Response> {
  if (!isDiscordConfigured()) return unavailable(req);
  if (handlers.GET) return handlers.GET(req);
  return new NextResponse(null, { status: 405 });
}
export async function POST(req: NextRequest): Promise<Response> {
  if (!isDiscordConfigured()) return unavailable(req);
  if (handlers.POST) return handlers.POST(req);
  return new NextResponse(null, { status: 405 });
}
```

## app/api/auth/logout/route.ts

Flags: MUTATION_NO_RATE_LIMIT MUTATION_NO_ZOD

```ts
import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth/session";

export async function GET(req: NextRequest) {
  await clearSessionCookie();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  return NextResponse.redirect(siteUrl);
}

export async function POST(req: NextRequest) {
  await clearSessionCookie();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  return NextResponse.redirect(siteUrl);
}

```

## app/api/cron/daily-refresh/route.ts

Flags: MUTATION_NO_RATE_LIMIT MUTATION_NO_ZOD

```ts
import { NextRequest, NextResponse } from "next/server";
import { lt } from "drizzle-orm";
import { refreshFromSteam } from "@/lib/steam-refresh";
import { expireOldBoosts } from "@/lib/boosts";
import { runAutoVoteForAll } from "@/lib/autovote";
import { db } from "../../../../packages/db/src/client";
import { serverStatusSnapshots } from "../../../../packages/db/src/schema";
export const maxDuration = 55;
async function cleanOldSnapshots() {
  try {
    await db.delete(serverStatusSnapshots)
      .where(lt(serverStatusSnapshots.timestamp, new Date(Date.now() - 30 * 86400000)));
  } catch (e) {
    return String((e as Error).message);
  }
  return "ok";
}
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  const manual = req.headers.get("x-cron-secret") ?? "";
  const ok = (secret && auth === "Bearer " + secret) || (secret && manual === secret);
  if (!ok) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  let steam = { games: 0, servers: 0 };
  try { steam = await refreshFromSteam(40); } catch { /* keep going */ }
  const cleaned = await cleanOldSnapshots();
  let boostsExpired = 0;
  let autovote = { users: 0, voted: 0, skipped: 0 };
  try {
    boostsExpired = await expireOldBoosts();
    autovote = await runAutoVoteForAll(100);
  } catch (e) {
    console.error("[daily-refresh autovote]", e);
  }
  return NextResponse.json({
    ok: true,
    steam,
    cleaned,
    boostsExpired,
    autovote,
    at: new Date().toISOString(),
  });
}
export async function POST(req: NextRequest) {
  return GET(req);
}
```

## app/api/v1/giveaways/[id]/enter/route.ts

Flags: MUTATION_NO_RATE_LIMIT MUTATION_NO_ZOD

```ts
import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../../../packages/db/src/client";
import { giveaways, giveawayEntries } from "../../../../../../packages/db/src/schema";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { id } = await params;

  const [gw] = await db.select().from(giveaways).where(eq(giveaways.id, id)).limit(1);
  if (!gw) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

  if (gw.status !== "active") {
    return NextResponse.json({ error: "NOT_ACTIVE" }, { status: 409 });
  }

  if (gw.endDate && new Date(gw.endDate) < new Date()) {
    return NextResponse.json({ error: "EXPIRED" }, { status: 410 });
  }

  const [existing] = await db.select().from(giveawayEntries)
    .where(and(
      eq(giveawayEntries.giveawayId, id),
      eq(giveawayEntries.userId, user.id)
    ))
    .limit(1);

  if (existing) {
    return NextResponse.json({ error: "ALREADY_ENTERED" }, { status: 409 });
  }

  await db.insert(giveawayEntries).values({
    giveawayId: id,
    userId: user.id,
  });

  await db.update(giveaways)
    .set({ participants: sql`COALESCE(${giveaways.participants}, 0) + 1` })
    .where(eq(giveaways.id, id));

  return NextResponse.json({ ok: true });
}
```

## app/api/v1/premium/autovote/route.ts

Flags: MUTATION_NO_RATE_LIMIT

```ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { requireRealSteam } from "@/lib/auth/guard";
import { getActivePremium } from "@/lib/premium";
import { db } from "../../../../../packages/db/src/client";
import { users } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
const Body = z.object({ enabled: z.boolean() });
export async function PATCH(req: NextRequest) {
  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const prem = await getActivePremium(user.id);
  if (body.data.enabled) {
    if (!prem || !prem.active) {
      return NextResponse.json({ error: "PREMIUM_REQUIRED" }, { status: 403 });
    }
  }
  await db.update(users).set({ autoVote: body.data.enabled }).where(eq(users.id, user.id));
  return NextResponse.json({ ok: true, autoVote: body.data.enabled });
}
```

## app/api/v1/premium/autovote/run/route.ts

Flags: MUTATION_NO_ZOD

```ts
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { runAutoVoteForUser } from "@/lib/autovote";
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("autovote-run:" + sha256(user.id + ":" + ip), 5, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const r = await runAutoVoteForUser(user.id);
  return NextResponse.json(r);
}
```

## app/api/v1/server/[id]/reviews/route.ts

Flags: MUTATION_NO_RATE_LIMIT

```ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../../../packages/db/src/client";
import { reviews, users } from "../../../../../../packages/db/src/schema";
const Body = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().max(1000).optional() });
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const { id } = await params;
  const existing = await db.select().from(reviews).where(eq(reviews.serverId, id)).limit(1);
  if (existing.some((r) => r.userId === user.id)) return NextResponse.json({ error: "ALREADY_REVIEWED" }, { status: 409 });
  const [r] = await db.insert(reviews).values({ serverId: id, userId: user.id, rating: body.data.rating, comment: body.data.comment }).returning();
  const [u] = await db.select({ name: users.name }).from(users).where(eq(users.id, user.id)).limit(1);
  return NextResponse.json({ ok: true, review: { ...r, userName: u?.name ?? "Аноним" } });
}
```

## app/api/v1.1/me/avatar/route.ts

Flags: MUTATION_NO_RATE_LIMIT MUTATION_NO_ZOD

```ts
import { NextResponse } from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function disabled() {
  return NextResponse.json(
    {
      error: "AVATAR_UPLOAD_DISABLED",
      message: "GAMEPORT использует Steam-аватар. Загрузка своего аватара отключена на текущем этапе.",
    },
    {
      status: 410,
      headers: {
        "cache-control": "no-store",
        "x-gameport-avatar-disabled": "1",
      },
    }
  );
}
export async function GET() {
  return disabled();
}
export async function POST() {
  return disabled();
}
export async function PUT() {
  return disabled();
}
export async function PATCH() {
  return disabled();
}
export async function DELETE() {
  return disabled();
}
```

## app/api/v1.1/promo/apply/route.ts

Flags: MUTATION_NO_RATE_LIMIT MUTATION_NO_ZOD

```ts
import { NextRequest, NextResponse } from "next/server";
import { eq, and, sql } from "drizzle-orm";
import { db } from "../../../../../packages/db/src/client";
import { promoCodes } from "../../../../../packages/db/src/schema";
export async function POST(req: NextRequest) {
  const body = await req.json();
  const code = body?.code?.trim().toUpperCase();
  if (!code) return NextResponse.json({ error: "CODE_REQUIRED" }, { status: 400 });
  const now = new Date();
  const [promo] = await db.select().from(promoCodes)
    .where(and(eq(promoCodes.code, code), eq(promoCodes.isActive, true)))
    .limit(1);
  if (!promo) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  if (promo.expiresAt && new Date(promo.expiresAt) < now) {
    return NextResponse.json({ error: "EXPIRED" }, { status: 410 });
  }
  if (promo.maxUses !== null && (promo.currentUses ?? 0) >= promo.maxUses) {
    return NextResponse.json({ error: "EXHAUSTED" }, { status: 410 });
  }
  await db.update(promoCodes).set({ currentUses: sql`${promoCodes.currentUses} + 1` }).where(eq(promoCodes.id, promo.id));
  return NextResponse.json({
    ok: true,
    discount: promo.discount,
    type: promo.type ?? "percentage",
  });
}
```

## app/api/v1.1/server/apikeys/route.ts

Flags: MUTATION_NO_RATE_LIMIT

```ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { isOwnerOfServer } from "@/lib/claims";
import { createKey, listKeys, revokeKey } from "@/lib/apikeys";
const Create = z.object({ serverId: z.uuid(), label: z.string().min(1).max(64).default("default") });
const Revoke = z.object({ id: z.uuid() });
export async function GET() {
  const user = await getSessionUser(); if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  return NextResponse.json({ keys: await listKeys(user.id) });
}
export async function POST(req: NextRequest) {
  const user = await getSessionUser(); if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = Create.safeParse(await req.json().catch(() => null)); if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  if (!(await isOwnerOfServer(user.id, body.data.serverId))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const { plaintext, prefix } = await createKey(body.data.serverId, user.id, body.data.label);
  return NextResponse.json({ prefix, plaintext, warn: "Сохраните ключ - он больше не будет показан." });
}
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser(); if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = Revoke.safeParse(await req.json().catch(() => null)); if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  await revokeKey(body.data.id, user.id);
  return NextResponse.json({ ok: true });
}
```

## app/api/v1.1/server/claim/check/route.ts

Flags: MUTATION_NO_RATE_LIMIT

```ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRealSteam } from "@/lib/auth/guard";
import { verifyChallenge } from "@/lib/claims";
export const runtime = "nodejs";
const Body = z.object({ serverId: z.uuid() });
export async function POST(req: NextRequest) {
  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const ok = await verifyChallenge(body.data.serverId, user.id);
  return NextResponse.json({ verified: ok });
}
```

## app/api/v1.1/shop/products/route.ts

Flags: MUTATION_NO_RATE_LIMIT

```ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { isOwnerOfServer } from "@/lib/claims";
import { db } from "../../../../../packages/db/src/client";
import { products } from "../../../../../packages/db/src/schema";

const Create = z.object({ serverId: z.uuid(), name: z.string().min(1).max(100), description: z.string().max(500).optional(), price: z.number().int().min(1), category: z.string().optional(), rconCommand: z.string().max(500).optional() });
const Delete = z.object({ productId: z.uuid() });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const rows = await db.select().from(products);
  return NextResponse.json({ products: rows });
}
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const b = Create.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  if (!(await isOwnerOfServer(user.id, b.data.serverId))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  await db.insert(products).values({ serverId: b.data.serverId, name: b.data.name, description: b.data.description, price: b.data.price, category: b.data.category, rconCommand: b.data.rconCommand });
  return NextResponse.json({ ok: true });
}
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const b = Delete.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const [p] = await db.select().from(products).where(eq(products.id, b.data.productId)).limit(1);
  if (!p) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  if (!(await isOwnerOfServer(user.id, p.serverId!))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  await db.delete(products).where(eq(products.id, b.data.productId));
  return NextResponse.json({ ok: true });
}
```

## app/api/v1.1/webhooks/robokassa/route.ts

Flags: MUTATION_NO_RATE_LIMIT MUTATION_NO_ZOD WEBHOOK_NO_SIGNATURE

```ts
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getProvider } from "@/lib/payments";
import { deliverPayment } from "@/lib/delivery";
import { applyPremiumFromPayment } from "@/lib/premium";
import { notify } from "@/lib/notify";
import { sendEmail } from "@/lib/email";
import { db } from "../../../../../packages/db/src/client";
import { payments, users } from "../../../../../packages/db/src/schema";
export const maxDuration = 30;
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const headers: Record<string, string | null> = {};
  req.headers.forEach((v, k) => { headers[k] = v; });
  const r = await getProvider("robokassa").verifyWebhook(raw, headers);
  if (!r.ok) return new NextResponse("FAIL:" + (r.error ?? ""), { status: 400 });
  if (r.paymentId) {
    const [pay] = await db.select().from(payments).where(eq(payments.id, r.paymentId)).limit(1);
    try {
      if (pay && !pay.serverId) await applyPremiumFromPayment(r.paymentId);
      else await deliverPayment(r.paymentId, 1);
      const amount = pay ? (pay.amount / 100).toFixed(0) : "?";
      await notify("💳 Оплата получена: " + amount + " ₽ (payment " + r.paymentId + ")");
      if (pay?.userId) {
        const [u] = await db.select({ email: users.email, name: users.name }).from(users).where(eq(users.id, pay.userId)).limit(1);
        if (u?.email) await sendEmail(u.email, "GAMEPORT: оплата получена", "<p>Спасибо! Платёж на " + amount + " ₽ обработан.</p>");
      }
    } catch { /* retry via cron */ }
  }
  return new NextResponse("OK" + (r.paymentId ? ":" + r.paymentId : ""));
}
```

