import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session-server";
import { resolveAdmin } from "@/lib/admin";
import { db } from "../../../../packages/db/src/client";
import { users, subscriptionHistory } from "../../../../packages/db/src/schema";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const GrantSchema = z.object({
  userId: z.string().min(3).max(64),
  tier: z.enum(["free", "premium", "pro", "max"]),
  duration: z.enum(["1m", "3m", "6m", "1y"]).optional(),
  reason: z.string().max(255).optional(),
});
async function requireAdmin() {
  const session = await getSessionUser();
  if (!session) return null;
  const isAdmin = await resolveAdmin(session);
  return isAdmin ? session : null;
}
export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("admin:subs:" + sha256(admin.id + ":" + ip), 100, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const parsed = GrantSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.issues }, { status: 400 });
  }
  const { userId, tier, duration, reason } = parsed.data;
  // Cannot grant to self
  if (userId === admin.id) {
    return NextResponse.json({ error: "CANNOT_GRANT_SELF" }, { status: 400 });
  }
  const [targetUser] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!targetUser) {
    return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  }
  let expiresAt = null;
  if (tier !== "free" && duration) {
    const days = { "1m": 30, "3m": 90, "6m": 180, "1y": 365 }[duration];
    expiresAt = new Date(Date.now() + days * 86400000);
  }
  await db.update(users).set({
    premiumTier: tier,
    premiumExpiresAt: expiresAt,
    isPro: tier !== "free",
  }).where(eq(users.id, userId));
  await db.insert(subscriptionHistory).values({
    userId,
    action: tier === "free" ? "revoke" : "grant",
    tier,
    duration,
    grantedBy: admin.id,
    reason: reason ?? "Admin action",
  });
  return NextResponse.json({ ok: true, userId, tier, expiresAt });
}
export async function GET(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const userId = req.nextUrl.searchParams.get("userId");
  if (!userId) {
    return NextResponse.json({ error: "USER_ID_REQUIRED" }, { status: 400 });
  }
  const history = await db.select().from(subscriptionHistory)
    .where(eq(subscriptionHistory.userId, userId))
    .orderBy(subscriptionHistory.createdAt)
    .limit(50);
  return NextResponse.json({ history });
}