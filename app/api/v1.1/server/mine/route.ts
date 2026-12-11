import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../../packages/db/src/client";
import { servers, serverClaims } from "../../../../../packages/db/src/schema";
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const claims = await db.select({ serverId: serverClaims.serverId }).from(serverClaims).where(eq(serverClaims.userId, user.id));
  const ids = claims.map((c) => c.serverId);
  if (ids.length === 0) return NextResponse.json({ servers: [] });
  const rows = await db.select({ id: servers.id, name: servers.name, address: servers.address, port: servers.port }).from(servers).where(inArray(servers.id, ids));
  return NextResponse.json({ servers: rows });
}