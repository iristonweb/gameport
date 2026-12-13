import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRealSteam } from "@/lib/auth/guard";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { activateBooster } from "@/lib/boosts";
import { notify } from "@/lib/notify";
export const runtime = "nodejs";
const Body = z.object({ serverId: z.uuid() });
export async function POST(req: NextRequest) {
  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("boost:" + sha256(user.id + ":" + ip), 10, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const r = await activateBooster(user.id, body.data.serverId);
  if (!r.ok) return NextResponse.json({ error: r.error ?? "BOOST_FAILED" }, { status: 400 });
  await notify("Буст активирован: сервер " + body.data.serverId + " до " + (r.endsAt ?? ""));
  return NextResponse.json({ ok: true, endsAt: r.endsAt });
}