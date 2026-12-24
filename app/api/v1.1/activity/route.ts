import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "../../../../packages/db/src/client";
import { serverVotes, servers, users } from "../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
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
    return NextResponse.json({ items: rows });
  } catch {
    return NextResponse.json({ items: [] });
  }
}