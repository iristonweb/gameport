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