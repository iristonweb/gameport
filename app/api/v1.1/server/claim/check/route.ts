import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRealSteam } from "@/lib/auth/guard";
import { verifyChallenge } from "@/lib/claims";
export const runtime = "nodejs";
const Body = z.object({ serverId: z.uuid() });
export async function POST(req: NextRequest) {
  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const ok = await verifyChallenge(body.data.serverId, user.id);
  return NextResponse.json({ verified: ok });
}