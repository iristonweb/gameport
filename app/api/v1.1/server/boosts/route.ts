import { NextResponse } from "next/server";
import { and, desc, eq, gt } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../../packages/db/src/client";
import { serverBoosts, servers } from "../../../../../packages/db/src/schema";
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const rows = await db
    .select({
      serverId: serverBoosts.serverId,
      endsAt: serverBoosts.endsAt,
      name: servers.name,
    })
    .from(serverBoosts)
    .leftJoin(servers, eq(serverBoosts.serverId, servers.id))
    .where(and(
      eq(serverBoosts.userId, user.id),
      eq(serverBoosts.status, "active"),
      gt(serverBoosts.endsAt, new Date())
    ))
    .orderBy(desc(serverBoosts.endsAt))
    .limit(100);
  return NextResponse.json({
    boosts: rows.map((r) => ({
      serverId: r.serverId,
      endsAt: r.endsAt.toISOString(),
      name: r.name ?? "Сервер",
    })),
  });
}