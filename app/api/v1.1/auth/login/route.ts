import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, or } from "drizzle-orm";
import { setSessionCookie } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { verifyPassword } from "@/lib/auth/password";
import { db } from "../../../../../packages/db/src/client";
import { users, localAccounts } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
const Body = z.object({
  identity: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(72),
});
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID" }, { status: 400 });
  }
  const identity = parsed.data.identity.toLowerCase();
  const password = parsed.data.password;
  if (!(await rateLimit("auth-login:" + sha256(ip + ":" + identity), 10, 300000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  try {
    const [acc] = await db.select().from(localAccounts)
      .where(or(
        eq(localAccounts.email, identity),
        eq(localAccounts.username, identity)
      ))
      .limit(1);
    if (!acc) {
      return NextResponse.json({ error: "INVALID_CREDENTIALS" }, { status: 401 });
    }
    const [user] = await db.select().from(users)
      .where(eq(users.id, acc.userId))
      .limit(1);
    if (!user) {
      return NextResponse.json({ error: "INVALID_CREDENTIALS" }, { status: 401 });
    }
    if (!verifyPassword(password, acc.passwordHash)) {
      return NextResponse.json({ error: "INVALID_CREDENTIALS" }, { status: 401 });
    }
    await setSessionCookie({
      id: user.id,
      steamId: user.steamId ?? ("local:" + user.id),
      name: user.name ?? acc.username,
      avatar: user.image ?? null,
      isPro: !!user.isPro,
    });
    return NextResponse.json({ ok: true, userId: user.id, username: acc.username, displayName: user.name });
  } catch (e) {
    console.error("[auth-login]", e);
    return NextResponse.json({ error: "LOGIN_FAILED" }, { status: 500 });
  }
}