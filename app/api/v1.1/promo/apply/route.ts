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