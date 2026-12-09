import { NextRequest, NextResponse } from "next/server";
import { eq, sql, and } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../../../packages/db/src/client";
import { giveaways, giveawayEntries } from "../../../../../../packages/db/src/schema";
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { id } = await params;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit(`gw-enter:${sha256(ip)}`, 20, 60 * 60 * 1000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  try {
    const gw = await db.select().from(giveaways)
      .where(and(eq(giveaways.id, id), eq(giveaways.status, "active"))).limit(1);
    if (gw.length === 0) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    if (gw[0].endDate.getTime() < Date.now()) return NextResponse.json({ error: "ENDED" }, { status: 410 });
    await db.insert(giveawayEntries).values({ giveawayId: id, userId: user.id });
    await db.update(giveaways).set({ participants: sql`participants + 1` }).where(eq(giveaways.id, id));
    return NextResponse.json({ ok: true });
  } catch (e) {
    const code = String((e as { code?: string; cause?: { code?: string } })?.code ?? (e as { cause?: { code?: string } })?.cause?.code ?? "");
    if (code.includes("23505")) return NextResponse.json({ error: "ALREADY_JOINED" }, { status: 409 });
    return NextResponse.json({ error: "DB_UNAVAILABLE" }, { status: 503, headers: { "Retry-After": "30" } });
  }
}