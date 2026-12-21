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