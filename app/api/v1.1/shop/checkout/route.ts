import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { getProvider } from "@/lib/payments";
import { db } from "../../../../../packages/db/src/client";
import { shopProducts, servers } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const Body = z.object({
  serverId: z.uuid(),
  items: z.array(z.object({ productId: z.uuid(), quantity: z.number().int().min(1).max(99) })).min(1).max(20),
});
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("checkout:" + sha256(user.id + ":" + ip), 20, 60000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const { serverId, items } = body.data;
  const [srv] = await db.select({ id: servers.id }).from(servers).where(eq(servers.id, serverId)).limit(1);
  if (!srv) return NextResponse.json({ error: "SERVER_NOT_FOUND" }, { status: 404 });
  const ids = items.map((i) => i.productId);
  const rows = await db.select().from(shopProducts)
    .where(and(inArray(shopProducts.id, ids), eq(shopProducts.serverId, serverId), eq(shopProducts.isActive, true)));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const cart = [];
  for (const i of items) {
    const p = byId.get(i.productId);
    if (!p) return NextResponse.json({ error: "PRODUCT_NOT_FOUND", productId: i.productId }, { status: 404 });
    const price = Number(p.priceRub ?? 0);
    if (price <= 0) return NextResponse.json({ error: "PRODUCT_NOT_FIAT", productId: i.productId }, { status: 400 });
    if (p.stock !== null && Number(p.stock) < i.quantity) {
      return NextResponse.json({ error: "OUT_OF_STOCK", productId: i.productId }, { status: 409 });
    }
    // shop_products.price_rub is RUBLES; payment provider expects kopecks.
    cart.push({ productId: p.id, quantity: i.quantity, price: Math.round(price * 100), name: p.name });
  }
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const result = await getProvider().createPayment({
    serverId,
    userId: user.id,
    items: cart,
    returnUrl: site + "/dashboard/billing?paid=1",
    failUrl: site + "/servers/" + serverId + "/shop?paid=0",
  });
  return NextResponse.json(result);
}
