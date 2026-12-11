import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { verifyChallenge } from "@/lib/claims";
const Body = z.object({ serverId: z.uuid() });
export async function POST(req: NextRequest) {
  const user = await getSessionUser(); if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = Body.safeParse(await req.json().catch(() => null)); if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const ok = await verifyChallenge(body.data.serverId, user.id);
  return NextResponse.json({ verified: ok });
}