import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { requireRealSteam } from "@/lib/auth/guard";
import { db } from "../../../../../packages/db/src/client";
import { serverClaims } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
export async function GET() {
  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const rows = await db.select().from(serverClaims).where(eq(serverClaims.userId, user.id));
  return NextResponse.json({ claims: rows });
}