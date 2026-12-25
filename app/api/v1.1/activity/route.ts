import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../packages/db/src/client";
import { serverVotes, servers, users } from "../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? "unknown";
  if (!(await rateLimit("api:v1.1:activity:" + sha256(ip), 120, 60000))) {
    return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
  }
  try {
    const rows = await db
      .select({
        votedDay: serverVotes.votedDay,
        serverName: servers.name,
        serverId: servers.id,
        userName: users.name,
        userImage: users.image,
      })
      .from(serverVotes)
      .innerJoin(servers, eq(serverVotes.serverId, servers.id))
      .leftJoin(users, eq(serverVotes.userId, users.id))
      .orderBy(desc(serverVotes.votedDay))
      .limit(12);
    return NextResponse.json({ items: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ items: [] }, { headers: { "Cache-Control": "no-store" } });
  }
}