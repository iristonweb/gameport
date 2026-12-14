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