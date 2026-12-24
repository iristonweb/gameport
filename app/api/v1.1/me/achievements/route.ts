import { NextResponse } from "next/server";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { getProgress } from "@/lib/achievements";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const u = await getCheckedSessionUser();
  if (!u) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  try { return NextResponse.json({ items: await getProgress(u.id) }); }
  catch { return NextResponse.json({ error: "DB_UNAVAILABLE" }, { status: 503 }); }
}