import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "../../../../../packages/db/src/client";
import { serverVotes, servers } from "../../../../../packages/db/src/schema";
import { eq, and, gte, sql } from "drizzle-orm";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
const schema = z.object({ serverId: z.string().min(1) });
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const ipHash = sha256(ip + req.headers.get("user-agent"));
  // 1 голос на сервер в 12 часов
  if (!rateLimit(`vote:${ipHash}`, 20, 12 * 60 * 60 * 1000)) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  }
  const { serverId } = body.data;
  try {
    const since = new Date(Date.now() - 12 * 60 * 60 * 1000);
    const dup = await db
      .select({ id: serverVotes.id })
      .from(serverVotes)
      .where(and(eq(serverVotes.serverId, serverId), eq(serverVotes.ipHash, ipHash), gte(serverVotes.votedAt, since)))
      .limit(1);
    if (dup.length > 0) {
      return NextResponse.json({ error: "ALREADY_VOTED", retryAfter: "12h" }, { status: 409 });
    }
    await db.insert(serverVotes).values({ serverId, userId: null, ipHash });
    await db.update(servers).set({ votes: sql`votes + 1` }).where(eq(servers.id, serverId));
    return NextResponse.json({ ok: true });
  } catch {
    // mock-режим если БД недоступна
    return NextResponse.json({ ok: true, mock: true });
  }
}