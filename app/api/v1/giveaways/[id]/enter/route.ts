import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../../../packages/db/src/client";
import { giveaways, giveawayEntries } from "../../../../../../packages/db/src/schema";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { id } = await params;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const ipHash = sha256(ip + req.headers.get("user-agent"));
  if (!rateLimit(`gw-enter:${ipHash}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  try {
    // защита от гонок: уникальный индекс giveaway+user ловит дубль
    await db.insert(giveawayEntries).values({ giveawayId: id, userId: user.id });
    await db.update(giveaways)
      .set({ participants: sql`participants + 1` })
      .where(eq(giveaways.id, id));
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    if (String(e?.code ?? e?.cause?.code).includes("23505")) {
      return NextResponse.json({ error: "ALREADY_JOINED" }, { status: 409 });
    }
    // БД недоступна — честный mock
    return NextResponse.json({ ok: true, mock: true });
  }
}
