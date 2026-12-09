import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { getProvider } from "@/lib/payments";
import { db } from "../../../../../packages/db/src/client";
import { products, servers } from "../../../../../packages/db/src/schema";
import { isOwnerOfServer } from "@/lib/claims";
const Body = z.object({
  serverId: z.uuid(),
  items: z.array(z.object({ productId: z.uuid(), quantity: z.number().int().min(1).max(99) })).min(1),
});
export async function POST(req: NextRequest) {
  const user = await getSessionUser(); if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit(`checkout:${sha256(ip)}`, 20, 60_000))) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const body = Body.safeParse(await req.json().catch(() => null)); if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  if (!(await isOwnerOfServer(user.id, body.data.serverId))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const srv = (await db.select().from(servers).where(eq(servers.id, body.data.serverId)).limit(1))[0];
  if (!srv) return NextResponse.json({ error: "SERVER_NOT_FOUND" }, { status: 404 });
  const ids = body.data.items.map((i) => i.productId);
  const rows = await db.select().from(products).where(eq(products.serverId, body.data.serverId));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const cart = body.data.items.map((i) => {
    const p = byId.get(i.productId);
    if (!p) throw new Error(`product_${i.productId}_not_found`);
    return { productId: p.id, quantity: i.quantity, price: p.price, name: p.name };
  });
  const provider = getProvider();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const result = await provider.createPayment({
    serverId: body.data.serverId, userId: user.id, items: cart,
    returnUrl: `${site}/dashboard/shop?paid=1`, failUrl: `${site}/dashboard/shop?paid=0`,
  });
  return NextResponse.json(result);
}