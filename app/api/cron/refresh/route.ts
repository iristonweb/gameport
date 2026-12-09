import { NextRequest, NextResponse } from "next/server";
import { refreshFromSteam } from "@/lib/steam-refresh";
export const maxDuration = 30;
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || auth !== "Bearer " + secret) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  try {
    const r = await refreshFromSteam(20);
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message) }, { status: 500 });
  }
}