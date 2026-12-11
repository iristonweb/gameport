import { NextRequest, NextResponse } from "next/server";
import { refreshFromSteam } from "@/lib/steam-refresh";
import { db } from "../../../../packages/db/src/client";
import { serverStatusSnapshots } from "../../../../packages/db/src/schema";
import { lt } from "drizzle-orm";
export const maxDuration = 55;
async function cleanOldSnapshots() {
  try {
    await db.delete(serverStatusSnapshots)
      .where(lt(serverStatusSnapshots.timestamp, new Date(Date.now() - 30 * 86400000)));
  } catch (e) { return String((e as Error).message); }
  return "ok";
}
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  const manual = req.headers.get("x-cron-secret") ?? "";
  const ok = (secret && auth === "Bearer " + secret) || (secret && manual === secret);
  if (!ok) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  let steam = { games: 0, servers: 0 };
  try { steam = await refreshFromSteam(40); } catch { /* keep going */ }
  const cleaned = await cleanOldSnapshots();
  return NextResponse.json({ ok: true, steam, cleaned, at: new Date().toISOString() });
}
export async function POST(req: NextRequest) { return GET(req); }