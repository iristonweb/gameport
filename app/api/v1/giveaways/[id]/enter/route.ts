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