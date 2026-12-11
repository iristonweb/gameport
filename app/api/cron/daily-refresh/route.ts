import { NextRequest, NextResponse } from "next/server";
import { lt } from "drizzle-orm";
import { refreshFromSteam } from "@/lib/steam-refresh";
import { expireOldBoosts } from "@/lib/boosts";
import { runAutoVoteForAll } from "@/lib/autovote";
import { db } from "../../../../packages/db/src/client";
import { serverStatusSnapshots } from "../../../../packages/db/src/schema";
export const maxDuration = 55;
async function cleanOldSnapshots() {
  try {
    await db.delete(serverStatusSnapshots)
      .where(lt(serverStatusSnapshots.timestamp, new Date(Date.now() - 30 * 86400000)));
  } catch (e) {
    return String((e as Error).message);
  }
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
  let boostsExpired = 0;
  let autovote = { users: 0, voted: 0, skipped: 0 };
  try {
    boostsExpired = await expireOldBoosts();
    autovote = await runAutoVoteForAll(100);
  } catch (e) {
    console.error("[daily-refresh autovote]", e);
  }
  return NextResponse.json({
    ok: true,
    steam,
    cleaned,
    boostsExpired,
    autovote,
    at: new Date().toISOString(),
  });
}
export async function POST(req: NextRequest) {
  return GET(req);
}