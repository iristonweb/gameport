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
