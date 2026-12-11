import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../../packages/db/src/client";
import { payments, serverClaims } from "../../../../../packages/db/src/schema";
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const claims = await db.select({ serverId: serverClaims.serverId }).from(serverClaims).where(eq(serverClaims.userId, user.id));
  const ids = claims.map((c) => c.serverId);
  const mine = await db.select().from(payments).where(eq(payments.userId, user.id));
  const owned = ids.length ? await db.select().from(payments).where(inArray(payments.serverId, ids)) : [];
  const map = new Map([...mine, ...owned].map((p) => [p.id, p]));
  return NextResponse.json({ payments: [...map.values()] });
}