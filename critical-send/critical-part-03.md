schema.servers)
    .leftJoin(schema.games, eq(schema.servers.gameId, schema.games.id));
  const limit = pLimit(CONCURRENCY);
  let done = 0;
  await Promise.all(rows.map((row) => limit(async () => { await pollServer(row.s, row.g?.slug ?? null); done++; })));
  await db.delete(schema.serverStatusSnapshots)
    .where(lt(schema.serverStatusSnapshots.timestamp, new Date(Date.now() - RETENTION_DAYS * 86400_000)));
  console.log(`[worker] polled ${done}/${rows.length} servers`);
}
async function main() {
  console.log(`[worker] started, interval ${POLL_MS}ms, concurrency ${CONCURRENCY}`);
  for (;;) {
    const started = Date.now();
    try { await tick(); } catch (e) { console.error("[worker] tick failed:", e); }
    await new Promise((r) => setTimeout(r, Math.max(1000, POLL_MS - (Date.now() - started))));
  }
}
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.on(sig, async () => { await pool.end(); process.exit(0); });
}
main().catch((e) => { console.error("[worker] fatal:", e); process.exit(1); });

--- FILE: app/api/v1.1/promo/apply/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../../../../../packages/db/src/client";
import { promoCodes } from "../../../../../packages/db/src/schema";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { getSessionUser } from "@/lib/auth/session";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const Body = z.object({
  code: z.string().min(3).max(64),
});
function clientKey(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for") ?? "";
  const first = forwarded.split(",")[0]?.trim();
  return first && first.length > 0 ? first : "unknown";
}
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  const identity = user?.id ?? sha256(clientKey(req));
  const allowed = await rateLimit("promo:apply:" + identity, 10, 60_000);
  if (!allowed) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "CODE_REQUIRED" }, { status: 400 });
  }
  const code = parsed.data.code.trim().toUpperCase();
  if (code.length < 3) {
    return NextResponse.json({ error: "CODE_REQUIRED" }, { status: 400 });
  }
  // Single atomic statement: the guard and the increment happen together,
  // so concurrent requests can never exceed maxUses.
  const [claimed] = await db
    .update(promoCodes)
    .set({ currentUses: sql`${promoCodes.currentUses} + 1` })
    .where(
      and(
        eq(promoCodes.code, code),
        eq(promoCodes.isActive, true),
        sql`(${promoCodes.expiresAt} IS NULL OR ${promoCodes.expiresAt} > now())`,
        sql`(${promoCodes.maxUses} IS NULL OR ${promoCodes.currentUses} < ${promoCodes.maxUses})`
      )
    )
    .returning({
      id: promoCodes.id,
      discount: promoCodes.discount,
      type: promoCodes.type,
    });
  if (claimed) {
    return NextResponse.json({
      ok: true,
      discount: claimed.discount,
      type: claimed.type ?? "percentage",
    });
  }
  // Failure path only: read only, no increment. Preserves legacy error codes.
  const [promo] = await db
    .select()
    .from(promoCodes)
    .where(and(eq(promoCodes.code, code), eq(promoCodes.isActive, true)))
    .limit(1);
  if (!promo) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  if (promo.expiresAt && new Date(promo.expiresAt) < new Date()) {
    return NextResponse.json({ error: "EXPIRED" }, { status: 410 });
  }
  return NextResponse.json({ error: "EXHAUSTED" }, { status: 410 });
}

--- FILE: app/api/v1/giveaways/[id]/enter/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/security/rate-limit";
import { db } from "../../../../../../packages/db/src/client";
import { giveaways, giveawayEntries } from "../../../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const IdSchema = z.string().uuid();
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const allowed = await rateLimit("giveaway:enter:" + user.id, 10, 60_000);
  if (!allowed) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const { id } = await params;
  const parsedId = IdSchema.safeParse(id);
  if (!parsedId.success) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const [gw] = await db.select().from(giveaways).where(eq(giveaways.id, id)).limit(1);
  if (!gw) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  if (gw.status !== "active") {
    return NextResponse.json({ error: "NOT_ACTIVE" }, { status: 409 });
  }
  if (gw.endDate && new Date(gw.endDate) < new Date()) {
    return NextResponse.json({ error: "EXPIRED" }, { status: 410 });
  }
  const [existing] = await db
    .select()
    .from(giveawayEntries)
    .where(and(eq(giveawayEntries.giveawayId, id), eq(giveawayEntries.userId, user.id)))
    .limit(1);
  if (existing) {
    return NextResponse.json({ error: "ALREADY_ENTERED" }, { status: 409 });
  }
  await db
    .insert(giveawayEntries)
    .values({ giveawayId: id, userId: user.id })
    .onConflictDoNothing();
  // participants is derived from the actual entry count, so it self-heals
  // instead of drifting on every retry or duplicate request.
  const [countRow] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(giveawayEntries)
    .where(eq(giveawayEntries.giveawayId, id));
  await db.update(giveaways).set({ participants: countRow?.c ?? 0 }).where(eq(giveaways.id, id));
  return NextResponse.json({ ok: true });
}

--- FILE: app/api/v1/tickets/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, desc } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../packages/db/src/client";
import { tickets } from "../../../../packages/db/src/schema";
const schema = z.object({
  subject: z.string().min(3).max(200),
  message: z.string().min(10).max(5000),
  priority: z.enum(["low", "normal", "high", "critical"]).default("normal"),
});
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit(`ticket:${sha256(ip)}`, 5, 60 * 60 * 1000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    const row = await db.insert(tickets).values({
      userId: user.id, subject: body.data.subject, message: body.data.message, priority: body.data.priority,
    }).returning({ id: tickets.id });
    return NextResponse.json({ ok: true, id: row[0]?.id });
  } catch {
    return NextResponse.json({ error: "DB_UNAVAILABLE" }, { status: 503, headers: { "Retry-After": "30" } });
  }
}
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  try {
    const rows = await db.select().from(tickets).where(eq(tickets.userId, user.id)).orderBy(desc(tickets.createdAt)).limit(50);
    return NextResponse.json({ tickets: rows });
  } catch {
    return NextResponse.json({ error: "DB_UNAVAILABLE" }, { status: 503 });
  }
}

--- FILE: app/api/v1.1/shop/credits/checkout/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRealSteam } from "@/lib/auth/guard";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { placeOrder } from "@/lib/shop-engine";
export const runtime = "nodejs";
const Body = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1).max(10).default(1),
});
export async function POST(req: NextRequest) {
  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("credits:checkout:" + sha256(user.id + ":" + ip), 30, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const result = await placeOrder(user.id, parsed.data.productId, parsed.data.quantity);
  if (!result.ok) {
    const status =
      result.error === "INSUFFICIENT_CREDITS" ? 402 :
      result.error === "OUT_OF_STOCK" ? 409 :
      result.error === "LIMIT_REACHED" ? 409 :
      result.error === "PRODUCT_NOT_FOUND" ? 404 : 400;
    return NextResponse.json({ error: result.error }, { status });
  }
  return NextResponse.json({ ok: true, orderId: result.orderId, status: result.status, remainingCredits: result.remainingCredits });
}

--- FILE: app/api/v1.1/shop/[serverId]/products/route.ts ---
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "../../../../../../packages/db/src/client";
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { guardPublicRead } from "@/lib/api-guard";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function unpack(res: unknown): any[] {
  if (Array.isArray(res)) return res;
  const r = res as { rows?: any[] };
  return r?.rows ?? [];
}
function mapProduct(p: any) {
  return {
    id: String(p.id ?? ""),
    name: String(p.name ?? p.title ?? "Товар"),
    description: p.description ?? null,
    category: String(p.category ?? "item"),
    priceCredits: Number(p.price_credits ?? p.priceCredits ?? 0),
    priceRub: p.price_rub == null ? null : Number(p.price_rub),
    stock: p.stock == null ? null : Number(p.stock),
    isActive: p.is_active == null ? true : Boolean(p.is_active),
    sortOrder: Number(p.sort_order ?? p.sortOrder ?? 0),
  };
}
export async function GET(_: Request, ctx: any) {
  // gp:public-read-guard
  const __guard = await guardPublicRead("v1.1:shop:server-products");
  if (!__guard.ok) return __guard.response;

  try {
    const params = await ctx?.params;
    const serverId = String(params?.serverId ?? "");
    if (!serverId) {
      return NextResponse.json({ products: [], tier: 0, error: "serverId required" }, { status: 400 });
    }
    let rows: any[] = [];
    let tier = 0;
    let error: string | null = null;
    // Tier 1: полный безопасный набор (без rcon_command наружу).
    try {
      rows = unpack(
        await db.execute(sql`
          SELECT
            id,
            name,
            description,
            category,
            price_credits,
            price_rub,
            stock,
            is_active,
            sort_order
          FROM shop_products
          WHERE server_id = ${serverId}
            AND is_active = true
          ORDER BY sort_order DESC, id DESC
        `)
      );
      tier = 1;
    } catch (e1: any) {
      error = String(e1?.message ?? e1);
      // Tier 2: если вдруг нет name/description.
      try {
        rows = unpack(
          await db.execute(sql`
            SELECT
              id,
              category,
              price_credits,
              price_rub,
              stock,
              is_active,
              sort_order
            FROM shop_products
            WHERE server_id = ${serverId}
              AND is_active = true
            ORDER BY sort_order DESC, id DESC
          `)
        );
        tier = 2;
        error = null;
      } catch (e2: any) {
        error = String(e2?.message ?? e2);
        // Tier 3: минимальный fallback.
        try {
          rows = unpack(
            await db.execute(sql`
              SELECT
                id,
                category,
                price_credits,
                price_rub,
                stock
              FROM shop_products
              WHERE server_id = ${serverId}
            `)
          );
          tier = 3;
          error = null;
        } catch (e3: any) {
          error = String(e3?.message ?? e3);
        }
      }
    }
    return NextResponse.json({
      products: rows.map(mapProduct),
      tier,
      error,
    });
  } catch (e: any) {
    return NextResponse.json({
      products: [],
      tier: 0,
      error: String(e?.message ?? e),
    });
  }
}

--- FILE: app/api/v1.1/shop/credits/products/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { requireRealSteam } from "@/lib/auth/guard";
import { isOwnerOfServer } from "@/lib/claims";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { listProducts } from "@/lib/shop-engine";
import { isRconTemplateSafe } from "@/lib/shop";
import { db } from "../../../../../../packages/db/src/client";
import { servers, shopProducts, users } from "../../../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const Create = z.object({
  serverId: z.string().uuid(),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
  priceCredits: z.number().int().min(1).max(100000),
  category: z.enum(["vip", "resource", "service", "cosmetic", "bundle"]).default("resource"),
  rconCommand: z.string().trim().max(500).optional(),
  stock: z.number().int().min(0).max(100000).optional(),
  maxPerUser: z.number().int().min(1).max(1000).optional(),
});
export async function GET(req: NextRequest) {
  // gp:anon-rate-limit
    const __h = req.headers;
    const __ip = __h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? (__h.get("x-real-ip") ?? "unknown");
    if (!(await rateLimit("api:api:v1:1:shop:credits:products:" + sha256(__ip), 120, 60000))) {
      return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
    }

  const serverId = req.nextUrl.searchParams.get("serverId");
  if (!serverId || !z.string().uuid().safeParse(serverId).success) {
    return NextResponse.json({ error: "INVALID_SERVER" }, { status: 400 });
  }
  const products = await listProducts(serverId);
  return NextResponse.json({ ok: true, products });
}
export async function POST(req: NextRequest) {
  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("credits:products:" + sha256(user.id + ":" + ip), 30, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const parsed = Create.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const b = parsed.data;
  if (!isRconTemplateSafe(b.rconCommand)) {
    return NextResponse.json({ error: "UNSAFE_RCON_TEMPLATE" }, { status: 400 });
  }
  const [srv] = await db.select({ id: servers.id }).from(servers).where(eq(servers.id, b.serverId)).limit(1);
  if (!srv) return NextResponse.json({ error: "SERVER_NOT_FOUND" }, { status: 404 });
  const [me] = await db.select({ role: users.role }).from(users).where(eq(users.id, user.id)).limit(1);
  const isAdmin = me?.role === "admin";
  if (!isAdmin && !(await isOwnerOfServer(user.id, b.serverId))) {
    return NextResponse.json({ error: "OWNER_REQUIRED" }, { status: 403 });
  }
  const [product] = await db.insert(shopProducts).values({
    serverId: b.serverId,
    name: b.name,
    description: b.description ?? null,
    priceCredits: b.priceCredits,
    category: b.category,
    rconCommand: b.rconCommand ?? null,
    stock: b.stock ?? null,
    maxPerUser: b.maxPerUser ?? null,
  }).returning();
  return NextResponse.json({ ok: true, product });
}

--- FILE: app/api/v1.1/shop/products/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { isOwnerOfServer } from "@/lib/claims";
import { resolveAdmin } from "@/lib/admin";
import { isRconTemplateSafe } from "@/lib/shop";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../../packages/db/src/client";
import { shopProducts, serverClaims } from "../../../../../packages/db/src/schema";
import { headers } from "next/headers";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const Create = z.object({
  serverId: z.uuid(),
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).optional(),
  priceRub: z.number().int().min(100).max(100000000),
  category: z.string().trim().max(32).optional(),
  rconCommand: z.string().trim().max(500).optional(),
  stock: z.number().int().min(0).max(100000).optional(),
  maxPerUser: z.number().int().min(1).max(1000).optional(),
});
const Delete = z.object({ productId: z.uuid() });
export async function GET() {
  // gp:anon-rate-limit
    const __h = await headers();
    const __ip = __h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? (__h.get("x-real-ip") ?? "unknown");
    if (!(await rateLimit("api:api:v1:1:shop:products:" + sha256(__ip), 120, 60000))) {
      return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
    }

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (await resolveAdmin(user)) {
    return NextResponse.json({ products: await db.select().from(shopProducts) });
  }
  const claims = await db.select({ serverId: serverClaims.serverId }).from(serverClaims)
    .where(and(eq(serverClaims.userId, user.id), eq(serverClaims.status, "verified")));
  const ids = claims.map((c) => c.serverId);
  if (ids.length === 0) return NextResponse.json({ products: [] });
  const rows = await db.select().from(shopProducts).where(inArray(shopProducts.serverId, ids));
  return NextResponse.json({ products: rows });
}
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("shop:products:" + sha256(user.id + ":" + ip), 30, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const b = Create.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "INVALID", issues: b.error.issues }, { status: 400 });
  if (!isRconTemplateSafe(b.data.rconCommand)) {
    return NextResponse.json({ error: "UNSAFE_RCON_TEMPLATE" }, { status: 400 });
  }
  if (!(await resolveAdmin(user)) && !(await isOwnerOfServer(user.id, b.data.serverId))) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  const [row] = await db.insert(shopProducts).values({
    serverId: b.data.serverId,
    name: b.data.name,
    description: b.data.description ?? null,
    category: b.data.category ?? "other",
    priceCredits: 0,
    priceRub: b.data.priceRub,
    rconCommand: b.data.rconCommand ?? null,
    stock: b.data.stock ?? null,
    maxPerUser: b.data.maxPerUser ?? null,
    isActive: true,
  }).returning();
  return NextResponse.json({ ok: true, product: row });
}
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const b = Delete.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const [p] = await db.select().from(shopProducts).where(eq(shopProducts.id, b.data.productId)).limit(1);
  if (!p) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  if (!(await resolveAdmin(user)) && !(await isOwnerOfServer(user.id, p.serverId))) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  await db.update(shopProducts).set({ isActive: false }).where(eq(shopProducts.id, b.data.productId));
  return NextResponse.json({ ok: true });
}


--- FILE: app/api/auth/discord/callback/route.ts ---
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

--- FILE: app/api/auth/logout/route.ts ---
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


--- FILE: app/api/auth/telegram/callback/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { createHash, createHmac, timingSafeEqual } from "crypto";
import { and, eq, ne } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { db } from "../../../../../packages/db/src/client";
import { users } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function verifyTelegramHash(params: Record<string, string>, botToken: string): boolean {
  const hash = params.hash;
  if (!hash) return false;
  const secret = createHash("sha256").update(botToken).digest();
  const dataCheckString = Object.keys(params)
    .filter((k) => k !== "hash" && params[k] !== undefined && params[k] !== "")
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("\n");
  const expected = createHmac("sha256", secret).update(dataCheckString).digest();
  let received: Buffer;
  try {
    received = Buffer.from(hash, "hex");
  } catch {
    return false;
  }
  return expected.length === received.length && timingSafeEqual(expected, received);
}
export async function GET(req: NextRequest) {
  const session = await getCheckedSessionUser();
  const nextRaw = req.nextUrl.searchParams.get("next") || "/dashboard/profile";
  const next = nextRaw.startsWith("/dashboard/profile") ? nextRaw : "/dashboard/profile";
  if (!session) {
    return NextResponse.redirect(new URL("/login?next=/dashboard/profile", req.url));
  }
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) {
    return NextResponse.redirect(new URL(next + "?error=social_config", req.url));
  }
  const params: Record<string, string> = {};
  req.nextUrl.searchParams.forEach((v, k) => {
    params[k] = v;
  });
  if (!verifyTelegramHash(params, botToken)) {
    return NextResponse.redirect(new URL(next + "?error=telegram_hash", req.url));
  }
  const authDate = Number(params.auth_date ?? 0);
  if (!Number.isFinite(authDate) || Math.abs(Math.floor(Date.now() / 1000) - authDate) > 300) {
    return NextResponse.redirect(new URL(next + "?error=telegram_stale", req.url));
  }
  const telegramId = String(params.id ?? "").trim();
  if (!telegramId) {
    return NextResponse.redirect(new URL(next + "?error=telegram_oauth", req.url));
  }
  const [occupied] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.telegramId, telegramId), ne(users.id, session.id)))
    .limit(1);
  if (occupied) {
    return NextResponse.redirect(new URL(next + "?error=telegram_already_bound", req.url));
  }
  const telegramUsername = String(params.username ?? "").trim() || null;
  await db
    .update(users)
    .set({
      telegramId,
      telegramUsername,
      telegramVerifiedAt: new Date(),
    })
    .where(eq(users.id, session.id));
  return NextResponse.redirect(new URL(next + "?telegram=1", req.url));
}

--- FILE: app/api/v1.1/auth/login/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, or } from "drizzle-orm";
import { setSessionCookie } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { verifyPassword } from "@/lib/auth/password";
import { db } from "../../../../../packages/db/src/client";
import { users, localAccounts } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
const Body = z.object({
  identity: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(72),
});
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID" }, { status: 400 });
  }
  const identity = parsed.data.identity.toLowerCase();
  const password = parsed.data.password;
  if (!(await rateLimit("auth-login:" + sha256(ip + ":" + identity), 10, 300000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  try {
    const [acc] = await db.select().from(localAccounts)
      .where(or(
        eq(localAccounts.email, identity),
        eq(localAccounts.username, identity)
      ))
      .limit(1);
    if (!acc) {
      return NextResponse.json({ error: "INVALID_CREDENTIALS" }, { status: 401 });
    }
    const [user] = await db.select().from(users)
      .where(eq(users.id, acc.userId))
      .limit(1);
    if (!user) {
      return NextResponse.json({ error: "INVALID_CREDENTIALS" }, { status: 401 });
    }
    if (!verifyPassword(password, acc.passwordHash)) {
      return NextResponse.json({ error: "INVALID_CREDENTIALS" }, { status: 401 });
    }
    await setSessionCookie({
      id: user.id,
      steamId: user.steamId ?? ("local:" + user.id),
      name: user.name ?? acc.username,
      avatar: user.image ?? null,
      isPro: !!user.isPro,
    });
    return NextResponse.json({ ok: true, userId: user.id, username: acc.username, displayName: user.name });
  } catch (e) {
    console.error("[auth-login]", e);
    return NextResponse.json({ error: "LOGIN_FAILED" }, { status: 500 });
  }
}

--- FILE: app/api/v1.1/auth/register/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { setSessionCookie } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { hashPassword } from "@/lib/auth/password";
import { db } from "../../../../../packages/db/src/client";
import { users, localAccounts } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
const Body = z.object({
  email: z.string().trim().email("INVALID_EMAIL").max(254),
  username: z.string().trim().regex(/^[a-zA-Z0-9_]{3,24}$/, "INVALID_USERNAME"),
  displayName: z.string().trim().min(2, "SHORT_NAME").max(32, "LONG_NAME"),
  password: z.string().min(8, "SHORT_PASSWORD").max(72, "LONG_PASSWORD"),
});
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID", details: parsed.error.flatten() }, { status: 400 });
  }
  const email = parsed.data.email.toLowerCase();
  const username = parsed.data.username.toLowerCase();
  const displayName = parsed.data.displayName.trim();
  const password = parsed.data.password;
  if (!(await rateLimit("auth-register:" + sha256(ip + ":" + email + ":" + username), 5, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  try {
    const [byEmail] = await db.select({ id: localAccounts.id })
      .from(localAccounts)
      .where(eq(localAccounts.email, email))
      .limit(1);
    if (byEmail) {
      return NextResponse.json({ error: "EMAIL_EXISTS" }, { status: 409 });
    }
    const [byUsername] = await db.select({ id: localAccounts.id })
      .from(localAccounts)
      .where(eq(localAccounts.username, username))
      .limit(1);
    if (byUsername) {
      return NextResponse.json({ error: "USERNAME_EXISTS" }, { status: 409 });
    }
    const userId = "local:" + randomUUID();
    const passwordHash = hashPassword(password);
    const [user] = await db.insert(users).values({
      id: userId,
      name: displayName,
      email,
      image: null,
      steamId: null,
      role: "user",
      premiumTier: "free",
      isPro: false,
      bonusVotes: 0,
      boosters: 0,
      autoVote: false,
    }).returning();
    if (!user) {
      return NextResponse.json({ error: "REGISTER_FAILED" }, { status: 500 });
    }
    await db.insert(localAccounts).values({
      userId: user.id,
      email,
      username,
      passwordHash,
    });
    await setSessionCookie({
      id: user.id,
      steamId: user.steamId ?? ("local:" + user.id),
      name: user.name ?? username,
      avatar: user.image ?? null,
      isPro: !!user.isPro,
    });
    return NextResponse.json({ ok: true, userId: user.id, username, displayName });
  } catch (e: any) {
    const msg = String(e?.message ?? e);
    if (msg.includes("unique") || msg.includes("23505")) {
      return NextResponse.json({ error: "CONFLICT" }, { status: 409 });
    }
    console.error("[auth-register]", e);
    return NextResponse.json({ error: "REGISTER_FAILED" }, { status: 500 });
  }
}

--- FILE: src/lib/auth/password.ts ---
import { randomBytes, scryptSync, timingSafeEqual } from "crypto";
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return salt + ":" + hash;
}
export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const salt = parts[0];
  const hashHex = parts[1];
  if (!salt || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

--- FILE: src/lib/security/oauth-env.ts ---
export function isDiscordConfigured(): boolean {
  return Boolean(
    process.env.DISCORD_CLIENT_ID &&
    process.env.DISCORD_CLIENT_SECRET &&
    process.env.DISCORD_REDIRECT_URI
  );
}
export function isTelegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN);
}

--- FILE: .env.example ---
# Auth (required, 32+ chars). Generate: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
AUTH_SECRET=
# Canonical site origin (no trailing slash), e.g. https://gameport.ru
NEXT_PUBLIC_SITE_URL=http://localhost:3000
# Steam Web API key (required for real nicknames/avatars): https://steamcommunity.com/dev/apikey
AUTH_STEAM_API_KEY=
# Neon: pooled (web) + direct (worker/scripts/migrations)
DATABASE_URL=[REDACTED]
DIRECT_URL=[REDACTED]
# Upstash Redis REST (rate limiting) - create free DB at upstash.com
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
# Worker: A2S poll interval ms (default 300000 = 5 min), concurrency
WORKER_POLL_MS=300000
WORKER_CONCURRENCY=10
# Secrets for later phases (RCON delivery, webhooks)
RCON_ENCRYPTION_KEY=
WEBHOOK_HMAC_SECRET=
WORKER_SHARED_SECRET=
# NOTE: do NOT set NODE_ENV manually; Next manages it.

--- FILE: app/api/cron/daily-refresh/route.ts ---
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

--- FILE: app/api/cron/poll-servers/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import crypto from "node:crypto";
import { db } from "../../../../packages/db/src/client";
import { probeA2s } from "@/lib/diag/a2s-probe";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
const GD: Record<string, string> = {
  rust: "rust", cs2: "csgo", csgo: "csgo", css: "css", cs16: "cs16",
  dayz: "dayz", ark: "arkse", "7dtd": "7d2d", "project-zomboid": "projectzomboid",
  unturned: "unturned", valheim: "valheim", gmod: "garrysmod", tf2: "tf2",
  l4d2: "l4d2", squad: "squad", arma3: "arma3", insurgency: "insurgency",
  mordhau: "mordhau", ns2: "ns2", svencoop: "svencoop", zps: "zps", nmrih: "nmrih",
  kf2: "killingfloor2", barotrauma: "barotrauma", spaceengineers: "spaceengineers",
  dst: "dontstarvetogether", starbound: "starbound", terraria: "terraria",
  factorio: "factorio", satisfactory: "satisfactory", scum: "scum",
  vrising: "vrising", enshrouded: "enshrouded", palworld: "palworld",
  theforest: "theforest", sons: "sonsoftheforest", grounded: "grounded",
  raft: "raft", subnautica: "subnautica", conan: "conanexiles",
  hll: "hellletloose", postscriptum: "postscriptum", rs2: "risingstorm2",
  ro2: "redorchestra2", blackmesa: "blackmesa", drg: "deeprockgalactic",
  ror2: "riskofrain2", chivalry2: "chivalry2", enlisted: "enlisted",
};
function auth(req: NextRequest): boolean {
  const s = (process.env.CRON_SECRET ?? "").trim();
  if (s.length < 16) return false;
  const a = req.headers.get("authorization") ?? "";
  const p = (a.startsWith("Bearer ") ? a.slice(7) : req.headers.get("x-cron-secret") ?? "").trim();
  if (!p) return false;
  const x = Buffer.from(p), y = Buffer.from(s);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
type Hit = { id: string; cur: number; mx: number; mp: string | null; pg: number | null };
export async function GET(req: NextRequest) {
  if (!auth(req)) return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  const started = Date.now();
  const size = Math.min(250, Math.max(10, Number(req.nextUrl.searchParams.get("size") ?? 200)));
  const res = await db.execute(sql`
    SELECT s.id, s.address, s.port, s.query_port, g.slug
    FROM servers s JOIN games g ON g.id = s.game_id
    ORDER BY s.updated_at ASC NULLS FIRST
    LIMIT ${size}
  `);
  const rows = ((res as any).rows ?? res) as Array<any>;
  const hits: Hit[] = [];
  const dead: string[] = [];
  let skipped = 0;
  const queue = [...rows];
  async function worker() {
    while (queue.length) {
      const r = queue.shift();
      if (!r) break;
      const type = GD[String(r.slug ?? "")];
      if (!type) { skipped++; continue; }
      const port = Number(r.query_port ?? r.port);
      const out = await probeA2s({ type, host: String(r.address), port, label: r.address + ":" + port }, 1500);
      if (out.ok) {
        const mx = Math.max(0, Number(out.maxPlayers ?? 0));
        const raw = Math.max(0, Number(out.players ?? 0));
        hits.push({ id: String(r.id), cur: mx > 0 ? Math.min(mx, raw) : raw, mx, mp: out.map ?? null, pg: out.ping ?? null });
      } else {
        dead.push(String(r.id));
      }
    }
  }
  await Promise.all(Array.from({ length: 40 }, worker));
  const pollMs = Date.now() - started;
  if (hits.length) {
    const vals = sql.join(hits.map(h => sql`(${h.id}::uuid, ${h.cur}::int, ${h.mx}::int, ${h.mp}::text, ${h.pg}::int)`), sql`, `);
    await db.execute(sql`
      UPDATE servers s
      SET status = 'online', current_players = v.cur, max_players = v.mx,
          map = v.mp, ping_ms = v.pg, updated_at = now()
      FROM (VALUES ${vals}) AS v(id, cur, mx, mp, pg)
      WHERE s.id = v.id
    `);
    await db.execute(sql`
      INSERT INTO server_status_snapshots (server_id, players, status, ping_ms)
      SELECT v.id, v.cur, 'online', v.pg FROM (VALUES ${vals}) AS v(id, cur, mx, mp, pg)
    `);
  }
  if (dead.length) {
    const ids = sql.join(dead.map(id => sql`${id}::uuid`), sql`, `);
    await db.execute(sql`
      UPDATE servers SET status = 'offline', current_players = 0, updated_at = now()
      WHERE id IN (${ids})
    `);
  }
  try { await db.execute(sql`DELETE FROM server_status_snapshots WHERE timestamp < now() - interval '7 days'`); } catch {}
  return NextResponse.json({ ok: true, polled: rows.length, online: hits.length, offline: dead.length, skipped, pollMs, totalMs: Date.now() - started });
}

--- FILE: app/api/cron/refresh-cache/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import crypto from "node:crypto";
import { db } from "../../../../packages/db/src/client";
import { TIERS } from "@/lib/premium";
import { RATING_SQL, SUSPECT_SQL } from "@/lib/rating";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function authorized(req: NextRequest): boolean {
  const secret = (process.env.CRON_SECRET ?? "").trim();
  if (secret.length < 16) return false;
  const auth = req.headers.get("authorization") ?? "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const provided = bearer || (req.headers.get("x-cron-secret") ?? "").trim();
  if (!provided) return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(secret, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
async function logRun(status: string, detail: string): Promise<void> {
  try {
    await db.execute(sql`
      INSERT INTO worker_runs (job, status, finished_at, "rows")
      VALUES ('refresh-cache', ${status}, now(), jsonb_build_object('detail', ${detail}))
    `);
  } catch {}
}
export async function GET(req: NextRequest): Promise<NextResponse> {
  if (!authorized(req)) return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  const started = Date.now();
  try {
    // Deterministic bot-farm flags live in src/lib/rating.ts (SUSPECT_SQL): slot overflow >150% + engine ceilings.
    await db.execute(sql.raw(SUSPECT_SQL));
    await db.execute(sql`UPDATE servers SET players_suspect = false WHERE status <> 'online'`);
    await db.execute(sql.raw(RATING_SQL));
    await db.execute(sql`
      INSERT INTO home_stats_cache (id, total_servers, total_players, active_servers, updated_at)
      SELECT 1, COUNT(*)::int,
             COALESCE(SUM(current_players) FILTER (WHERE NOT players_suspect), 0)::int,
             COUNT(*) FILTER (WHERE status='online')::int, now()
      FROM servers
      ON CONFLICT (id) DO UPDATE SET
        total_servers = EXCLUDED.total_servers, total_players = EXCLUDED.total_players,
        active_servers = EXCLUDED.active_servers, updated_at = now();
    `);
    await db.execute(sql`
      INSERT INTO game_catalog_cache (game_id, slug, name, cover_image, server_count, total_players, is_featured, updated_at)
      SELECT g.id::text, g.slug, g.name, g.cover_image,
             COUNT(s.id)::int,
             COALESCE(SUM(s.current_players) FILTER (WHERE NOT s.players_suspect), 0)::int,
             COALESCE(g.is_featured,false), now()
      FROM games g LEFT JOIN servers s ON s.game_id = g.id
      GROUP BY g.id, g.slug, g.name, g.cover_image, g.is_featured
      ON CONFLICT (game_id) DO UPDATE SET
        slug = EXCLUDED.slug, name = EXCLUDED.name, cover_image = EXCLUDED.cover_image,
        server_count = EXCLUDED.server_count, total_players = EXCLUDED.total_players,
        is_featured = EXCLUDED.is_featured, updated_at = now();
    `);
    await db.execute(sql`DELETE FROM server_catalog_cache;`);
    await db.execute(sql`
      WITH per_game AS (
        SELECT
          s.id::text AS server_id,
          jsonb_build_object(
            'id', s.id, 'name', s.name, 'address', s.address, 'port', s.port,
            'status', s.status, 'current_players', CASE WHEN COALESCE(s.max_players,0) > 0 THEN LEAST(COALESCE(s.current_players,0), s.max_players) ELSE COALESCE(s.current_players,0) END, 'max_players', s.max_players,
            'map', s.map, 'game_mode', s.game_mode, 'votes', s.votes, 'ping_ms', s.ping_ms,
            'is_vip', s.is_vip, 'logo', s.logo, 'banner', s.banner, 'activity_score', s.activity_score,
            'players_suspect', s.players_suspect,
            'game_name', g.name, 'game_cover', g.cover_image
          ) AS payload,
          ROW_NUMBER() OVER (
            PARTITION BY s.game_id
            ORDER BY
              CASE WHEN s.players_suspect THEN 1 ELSE 0 END,
              CASE WHEN s.status = 'online' THEN 0 ELSE 1 END,
              COALESCE(s.activity_score, 0) DESC,
              COALESCE(s.current_players, 0) DESC,
              COALESCE(s.votes, 0) DESC,
              s.updated_at DESC
          ) AS rn,
          COALESCE(SUM(s.current_players) FILTER (WHERE NOT s.players_suspect) OVER (PARTITION BY s.game_id), 0) AS game_players,
          CASE WHEN s.players_suspect THEN 0 ELSE COALESCE(s.current_players,0) END AS cur_players
        FROM servers s
        LEFT JOIN games g ON g.id = s.game_id
        WHERE COALESCE(s.max_players, 0) > 0 AND s.status <> 'maintenance'
      )
      INSERT INTO server_catalog_cache (server_id, rank, payload, updated_at)
      SELECT server_id,
             (ROW_NUMBER() OVER (ORDER BY rn ASC, game_players DESC, cur_players DESC))::int,
             payload, now()
      FROM per_game
      WHERE rn <= 60
      LIMIT 2000
      ON CONFLICT (server_id) DO UPDATE SET
        rank = EXCLUDED.rank, payload = EXCLUDED.payload, updated_at = now();
    `);
    const tierKeys = Object.keys(TIERS);
    if (tierKeys.length > 0) {
      const cases = sql.join(tierKeys.map((k) => sql`WHEN ${k} THEN ${Number((TIERS as Record<string, any>)[k]?.bonusVotes ?? 0)}`), sql` `);
      await db.execute(sql`
        UPDATE users SET bonus_votes = CASE premium_tier ${cases} ELSE 0 END
        WHERE bonus_votes <> (CASE premium_tier ${cases} ELSE 0 END)
      `);
    }
    await logRun("ok", String(Date.now() - started));
    return NextResponse.json({ ok: true, durationMs: Date.now() - started });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    await logRun("error", message.slice(0, 300));
    return NextResponse.json({ ok: false, error: message.slice(0, 300) }, { status: 500 });
  }
}

--- FILE: app/api/diag/db/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "../../../../packages/db/src/client";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
interface PgParts {
  present: boolean;
  parseOk?: boolean;
  scheme?: string;
  host?: string;
  port?: string;
  db?: string;
  passLen?: number;
  hasSslmode?: boolean;
  hasPgbouncer?: boolean;
}
function parsePg(value: string | undefined | null): PgParts {
  if (!value) return { present: false };
  const trimmed = value.trim();
  const m = /^(postgres(?:ql)?:\/\/)([^:@/]+)(?::([^@]*))?@([^:/]+):(\d+)\/([^?\s]+)(?:\?(.*))?$/.exec(trimmed);
  if (!m) return { present: true, parseOk: false };
  const query = m[7] ?? "";
  return {
    present: true,
    parseOk: true,
    scheme: m[1].replace(/:\/\//, ""),
    host: m[4],
    port: m[5],
    db: m[6],
    passLen: (m[3] ?? "").length,
    hasSslmode: /(^|[&?])sslmode=/i.test(query),
    hasPgbouncer: /(^|[&?])pgbouncer=true/i.test(query),
  };
}
function maskMessage(raw: string | undefined): string | undefined {
  if (!raw) return raw;
  return raw
    .replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2")
    .replace(/password\s*=\s*[^\s&]+/gi, "password=***")
    .slice(0, 200);
}
function authorized(req: NextRequest): boolean {
  const secret = process.env.GP_DIAG_SECRET ?? "";
  const provided = req.headers.get("x-gp-diag") ?? "";
  return secret.length >= 16 && provided === secret;
}
export async function GET(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  let probe: { ok: boolean; code?: string; message?: string } = { ok: false };
  try {
    await db.execute(sql`SELECT 1`);
    probe = { ok: true };
  } catch (e) {
    const err = e as { code?: string; message?: string };
    probe = { ok: false, code: err.code, message: maskMessage(err.message) };
  }
  return NextResponse.json(
    {
      ok: true,
      databaseUrl: parsePg(process.env.DATABASE_URL),
      directUrl: parsePg(process.env.DIRECT_URL),
      probe,
    },
    { headers: { "cache-control": "no-store" } }
  );
}

--- FILE: app/api/v1.1/deploy/route.ts ---
import { NextRequest, NextResponse } from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// gp:internal-secret
function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get("x-cron-secret");
  const bearer = req.headers.get("authorization");
  const provided = header ?? (bearer?.startsWith("Bearer ") ? bearer.slice(7).trim() : null);
  if (!provided || provided.length !== secret.length) return false;
  let diff = 0;
  for (let i = 0; i < secret.length; i++) {
    diff |= provided.charCodeAt(i) ^ secret.charCodeAt(i);
  }
  return diff === 0;
}
export async function GET(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  return NextResponse.json({
    ok: true,
    sha: process.env.VERCEL_GIT_COMMIT_SHA ?? null,
    deploymentId: process.env.VERCEL_DEPLOYMENT_ID ?? null,
    region: process.env.VERCEL_REGION ?? null,
  });
}


--- FILE: app/api/v1.1/diag/a2s/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { probeA2s } from "@/lib/diag/a2s-probe";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const Query = z.object({
  type: z.string().min(2).max(32).default("rust"),
  host: z.string().min(7).max(64),
  port: z.coerce.number().int().min(1).max(65535),
});
function authorized(req: NextRequest): boolean {
  const secret = process.env.GP_DIAG_SECRET ?? process.env.CRON_SECRET;
  if (!secret) return false;
  const provided = req.headers.get("x-diag-secret") ?? "";
  return provided.length > 0 && provided === secret;
}
export async function GET(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "unknown";
  if (!(await rateLimit("diag:a2s:" + sha256(ip), 20, 60_000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const url = new URL(req.url);
  const parsed = Query.safeParse({
    type: url.searchParams.get("type") ?? "rust",
    host: url.searchParams.get("host"),
    port: url.searchParams.get("port"),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID", issues: parsed.error.issues.map((i) => i.path.join(".")) }, { status: 400 });
  }
  const outcome = await probeA2s(parsed.data, 6000);
  return NextResponse.json(
    { platform: "vercel", runtime: "nodejs", ...outcome },
    { headers: { "cache-control": "no-store" } }
  );
}

--- FILE: app/api/v1.1/games/route.ts ---
import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "../../../../packages/db/src/client";
import { games } from "../../../../packages/db/src/schema";
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { headers } from "next/headers";
import { guardPublicRead } from "@/lib/api-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sanitizeError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return raw
    .replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2")
    .replace(/password\s*=\s*[^\s&]+/gi, "password=***")
    .slice(0, 180);
}

export async function GET() {
  // gp:public-read-guard
  const __guard = await guardPublicRead("v1.1:games");
  if (!__guard.ok) return __guard.response;

  try {
    const rows = await db
      .select({
        id: games.id,
        slug: games.slug,
        name: games.name,
        coverImage: games.coverImage,
      })
      .from(games)
      .orderBy(asc(games.name));

    return NextResponse.json({ ok: true, games: rows }, { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch (error) {
    console.error("[games] failed", sanitizeError(error));

    return NextResponse.json(
      {
        ok: false,
        error: "DATABASE_UNAVAILABLE",
      },
      {
        status: 503,
        headers: {
          "cache-control": "no-store",
        },
      }
    );
  }
}

--- FILE: app/api/v1.1/health/route.ts ---
import { NextResponse } from 'next/server';
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { headers } from "next/headers";
import { guardPublicRead } from "@/lib/api-guard";
export const dynamic = 'force-dynamic';
export async function GET() {
  // gp:public-read-guard
  const __guard = await guardPublicRead("v1.1:health");
  if (!__guard.ok) return __guard.response;

  return NextResponse.json({
    status: 'ok',
    service: 'gameport',
    timestamp: new Date().toISOString(),
  });
}

--- FILE: app/api/v1.1/me/avatar/route.ts ---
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

--- FILE: app/api/v1.1/me/email/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, ne } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { clearSessionCookie } from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/password";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../../packages/db/src/client";
import { localAccounts, users } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
const Body = z.object({
  currentPassword: z.string().min(1).max(72),
  newEmail: z.string().trim().email().max(254),
});
export async function POST(req: NextRequest) {
  const session = await getCheckedSessionUser();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("me:email:" + sha256(session.id + ":" + ip), 8, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const { currentPassword, newEmail } = parsed.data;
  const [local] = await db.select().from(localAccounts).where(eq(localAccounts.userId, session.id)).limit(1);
  if (!local) return NextResponse.json({ error: "LOCAL_ACCOUNT_REQUIRED" }, { status: 403 });
  if (!verifyPassword(currentPassword, local.passwordHash)) {
    return NextResponse.json({ error: "INVALID_CURRENT_PASSWORD" }, { status: 401 });
  }
  const [emailUser] = await db.select({ id