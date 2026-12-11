import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { getActivePremium } from "@/lib/premium";
import { db } from "../../../../../packages/db/src/client";
import { users } from "../../../../../packages/db/src/schema";
const Body = z.object({ enabled: z.boolean() });
export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const prem = await getActivePremium(user.id);
  if (body.data.enabled && (!prem || !prem.active || prem.autoVote === undefined)) {
    // allow turning off always; turning on requires an active premium with slots
    if (!prem || !prem.active) return NextResponse.json({ error: "PREMIUM_REQUIRED" }, { status: 403 });
  }
  await db.update(users).set({ autoVote: body.data.enabled }).where(eq(users.id, user.id));
  return NextResponse.json({ ok: true, autoVote: body.data.enabled });
}