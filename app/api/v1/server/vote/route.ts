import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, and, gte, sql } from "drizzle-orm";
import { db } from "../../../../../packages/db/src/client";
import { serverVotes, servers, serverClaims } from "../../../../../packages/db/src/schema";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { getSessionUser } from "@/lib/auth/session";
const schema = z.object({ serverId: z.uuid() });
const COOLDOWN_MS = 12 * 60 * 60 * 1000;
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const ipHash = sha256(ip);
  if (!(await rateLimit(`vote:${ipHash}`, 20, COOLDOWN_MS))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  const { serverId } = body.data;
  const user = await getSessionUser();
  if (user) {
    const own = await db.select({ id: serverClaims.id }).from(serverClaims)
      .where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.userId, user.id), eq(serverClaims.status, "verified")))
      .limit(1);
    if (own.length > 0) return NextResponse.json({ error: "SELF_VOTE" }, { status: 403 });
  }
  const today = new Date().toISOString().slice(0, 10);
  try {
    const since = new Date(Date.now() - COOLDOWN_MS);
    const dup = await db.select({ id: serverVotes.id }).from(serverVotes)
      .where(and(eq(serverVotes.serverId, serverId), eq(serverVotes.ipHash, ipHash), gte(serverVotes.votedAt, since)))
      .limit(1);
    if (dup.length > 0) return NextResponse.json({ error: "ALREADY_VOTED", retryAfter: "12h" }, { status: 409 });
    await db.insert(serverVotes).values({ serverId, userId: user?.id ?? null, ipHash, votedDay: today });
    await db.update(servers).set({ votes: sql`votes + 1` }).where(eq(servers.id, serverId));
    return NextResponse.json({ ok: true });
  } catch (e) {
    const code = String((e as { code?: string; cause?: { code?: string } })?.code ?? (e as { cause?: { code?: string } })?.cause?.code ?? "");
    if (code.includes("23505")) return NextResponse.json({ error: "ALREADY_VOTED" }, { status: 409 });
    return NextResponse.json({ error: "DB_UNAVAILABLE" }, { status: 503, headers: { "Retry-After": "30" } });
  }
}