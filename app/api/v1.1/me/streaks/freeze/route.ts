import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { purchaseStreakFreeze } from "@/lib/achievements";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const FREEZE_PRICE = 50;
const Body = z.object({ quantity: z.number().int().min(1).max(5).default(1) });
export async function POST(req: NextRequest) {
  const user = await getCheckedSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("streak-freeze:" + sha256(user.id + ":" + ip), 10, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const qty = parsed.data.quantity;
  const res = await purchaseStreakFreeze(user.id, FREEZE_PRICE * qty, qty);
  if (!res.ok) {
    const status =
      res.error === "INSUFFICIENT_CREDITS" ? 402 :
      res.error === "WALLET_UNAVAILABLE" ? 503 : 400;
    return NextResponse.json({ error: res.error ?? "PURCHASE_FAILED" }, { status });
  }
  return NextResponse.json({ ok: true, freezes: res.freezes, price: FREEZE_PRICE * qty });
}