import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../../packages/db/src/client";
import { serverClaims } from "../../../../../packages/db/src/schema";
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const claims = await db.select().from(serverClaims).where(eq(serverClaims.userId, user.id));
  return NextResponse.json({ claims });
}