import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { setSessionCookie } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../packages/db/src/client";
import { localAccounts, users } from "../../../../packages/db/src/schema";
export const runtime = "nodejs";
const PatchBody = z.object({
  name: z.string().trim().min(2).max(32),
});
async function getProfilePayload(userId: string) {
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const [l] = await db.select().from(localAccounts).where(eq(localAccounts.userId, userId)).limit(1);
  return { u, l };
}
export async function GET() {
  const session = await getCheckedSessionUser();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { u, l } = await getProfilePayload(session.id);
  if (!u) return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  return NextResponse.json({
    id: u.id,
    steamId: u.steamId,
    steamBound: !!u.steamId && !String(u.steamId).startsWith("local:"),
    name: u.name ?? session.name,
    avatar: u.customImage ?? u.image ?? session.avatar,
    email: l?.email ?? u.email ?? null,
    username: l?.username ?? null,
    role: u.role,
    isPro: Boolean(u.isPro),
    premiumTier: u.premiumTier,
    premiumExpiresAt: u.premiumExpiresAt,
    bonusVotes: u.bonusVotes,
    boosters: u.boosters,
    autoVote: u.autoVote,
  });
}
export async function PATCH(req: NextRequest) {
  const session = await getCheckedSessionUser();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("me:patch:" + sha256(session.id + ":" + ip), 30, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const parsed = PatchBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_NAME" }, { status: 400 });
  const name = parsed.data.name;
  await db.update(users).set({ name }).where(eq(users.id, session.id));
  const [u] = await db
    .select({
      id: users.id,
      steamId: users.steamId,
      name: users.name,
      image: users.image,
      customImage: users.customImage,
      isPro: users.isPro,
    })
    .from(users)
    .where(eq(users.id, session.id))
    .limit(1);
  if (!u) return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  await setSessionCookie({
    id: u.id,
    steamId: u.steamId ?? session.steamId,
    name: u.name ?? name,
    avatar: u.customImage ?? u.image ?? null,
    isPro: Boolean(u.isPro),
  });
  return NextResponse.json({ ok: true, name: u.name ?? name });
}