import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, count, eq, sql } from "drizzle-orm";
import { requireRealSteam } from "@/lib/auth/guard";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { isOwnerOfServer } from "@/lib/claims";
import { getEffectiveBonusVotes } from "@/lib/vote-budget";
import { executeVote } from "@/lib/vote-engine";
import { recordActivity } from "@/lib/achievements";
import { db } from "../../../../../packages/db/src/client";
import { servers, serverVotes } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
const Body = z.object({ serverId: z.string().uuid() });
export async function POST(req: NextRequest) {
  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("vote:" + sha256(ip), 5, 60_000))) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const { serverId } = parsed.data;
  if (await isOwnerOfServer(user.id, serverId)) return NextResponse.json({ error: "SELF_VOTE" }, { status: 403 });
  const [srv] = await db.select({ id: servers.id, votes: servers.votes }).from(servers).where(eq(servers.id, serverId)).limit(1);
  if (!srv) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const votedDay = new Date().toISOString().slice(0, 10);
  const ipHash = sha256(ip);
  const budget = 1 + (await getEffectiveBonusVotes(user.id));
  const [byUser] = await db.select({ c: count() }).from(serverVotes).where(and(eq(serverVotes.userId, user.id), eq(serverVotes.votedDay, votedDay)));
  const [byIp] = await db.select({ c: count() }).from(serverVotes).where(and(eq(serverVotes.ipHash, ipHash), eq(serverVotes.votedDay, votedDay)));
  const used = Math.max(byUser?.c ?? 0, byIp?.c ?? 0);
  if (used >= budget) return NextResponse.json({ error: "DAILY_LIMIT", budget, used }, { status: 429 });
  try {
    await db.insert(serverVotes).values({ serverId, userId: user.id, ipHash, votedDay });
  } catch {
    return NextResponse.json({ error: "ALREADY_VOTED_TODAY" }, { status: 409 });
  }
  await db.update(servers).set({ votes: sql`COALESCE(${servers.votes}, 0) + 1` }).where(eq(servers.id, serverId));
  let creditsEarned = 0; let balance = 0; let rewardError: string | null = null; let cooldownRemainingMs = 0;
  try {
    const vr = await executeVote(user.id, serverId, "manual");
    if (vr.ok) { creditsEarned = vr.creditsEarned; balance = vr.newBalance; } else { rewardError = vr.error ?? "REWARD_SKIPPED"; cooldownRemainingMs = vr.cooldownRemainingMs ?? 0; }
  } catch (e) { console.error("[vote] credit grant failed", e instanceof Error ? e.message : e); }
  try { await recordActivity(user.id, "votes"); } catch {}
  return NextResponse.json({ ok: true, votes: (srv.votes ?? 0) + 1, budget, used: used + 1, creditsEarned, balance, rewardError, cooldownRemainingMs });
}