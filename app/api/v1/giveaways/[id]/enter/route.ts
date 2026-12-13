import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../../../packages/db/src/client";
import { giveaways, giveawayEntries } from "../../../../../../packages/db/src/schema";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { id } = await params;

  const [gw] = await db.select().from(giveaways).where(eq(giveaways.id, id)).limit(1);
  if (!gw) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

  if (gw.status !== "active") {
    return NextResponse.json({ error: "NOT_ACTIVE" }, { status: 409 });
  }

  if (gw.endDate && new Date(gw.endDate) < new Date()) {
    return NextResponse.json({ error: "EXPIRED" }, { status: 410 });
  }

  const [existing] = await db.select().from(giveawayEntries)
    .where(and(
      eq(giveawayEntries.giveawayId, id),
      eq(giveawayEntries.userId, user.id)
    ))
    .limit(1);

  if (existing) {
    return NextResponse.json({ error: "ALREADY_ENTERED" }, { status: 409 });
  }

  await db.insert(giveawayEntries).values({
    giveawayId: id,
    userId: user.id,
  });

  await db.update(giveaways)
    .set({ participants: sql`COALESCE(${giveaways.participants}, 0) + 1` })
    .where(eq(giveaways.id, id));

  return NextResponse.json({ ok: true });
}