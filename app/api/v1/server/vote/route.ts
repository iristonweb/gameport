import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, count, eq, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { isOwnerOfServer } from "@/lib/claims";
import { getActivePremium } from "@/lib/premium";
import { db } from "../../../../../packages/db/src/client";
import { servers, serverVotes } from "../../../../../packages/db/src/schema";

const Body = z.object({
  serverId: z.string().uuid(),
});

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  if (!(await rateLimit("vote:" + sha256(ip), 5, 60_000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID" }, { status: 400 });
  }

  const { serverId } = parsed.data;

  if (user && (await isOwnerOfServer(user.id, serverId))) {
    return NextResponse.json({ error: "SELF_VOTE" }, { status: 403 });
  }

  const [srv] = await db.select({
    id: servers.id,
    votes: servers.votes,
  }).from(servers).where(eq(servers.id, serverId)).limit(1);

  if (!srv) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  const votedDay = new Date().toISOString().slice(0, 10);
  const ipHash = sha256(ip);

  const premium = user ? await getActivePremium(user.id) : null;
  const budget = 1 + (premium?.active ? premium.bonusVotes : 0);

  let used = 0;

  if (user) {
    const [byUser] = await db.select({ c: count() })
      .from(serverVotes)
      .where(and(
        eq(serverVotes.userId, user.id),
        eq(serverVotes.votedDay, votedDay)
      ));

    const [byIp] = await db.select({ c: count() })
      .from(serverVotes)
      .where(and(
        eq(serverVotes.ipHash, ipHash),
        eq(serverVotes.votedDay, votedDay)
      ));

    used = Math.max(byUser?.c ?? 0, byIp?.c ?? 0);
  } else {
    const [byIp] = await db.select({ c: count() })
      .from(serverVotes)
      .where(and(
        eq(serverVotes.ipHash, ipHash),
        eq(serverVotes.votedDay, votedDay)
      ));

    used = byIp?.c ?? 0;
  }

  if (used >= budget) {
    return NextResponse.json({ error: "DAILY_LIMIT", budget, used }, { status: 429 });
  }

  try {
    await db.insert(serverVotes).values({
      serverId,
      userId: user?.id ?? null,
      ipHash,
      votedDay,
    });
  } catch {
    return NextResponse.json({ error: "ALREADY_VOTED_TODAY" }, { status: 409 });
  }

  await db.update(servers)
    .set({ votes: sql`COALESCE(${servers.votes}, 0) + 1` })
    .where(eq(servers.id, serverId));

  return NextResponse.json({
    ok: true,
    votes: (srv.votes ?? 0) + 1,
    budget,
    used: used + 1,
  });
}