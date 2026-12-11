import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../../packages/db/src/client";
import { referrals } from "../../../../../packages/db/src/schema";
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const refs = await db.select().from(referrals).where(eq(referrals.referrerId, user.id));
  const code = refs[0]?.code ?? `GP${user.id.slice(-8).toUpperCase()}`;
  return NextResponse.json({ code, count: refs.length });
}