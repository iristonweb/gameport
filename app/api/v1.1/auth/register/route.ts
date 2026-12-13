import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { setSessionCookie } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { hashPassword } from "@/lib/auth/password";
import { db } from "../../../../../packages/db/src/client";
import { users, localAccounts } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
const Body = z.object({
  email: z.string().trim().email("INVALID_EMAIL").max(254),
  username: z.string().trim().regex(/^[a-zA-Z0-9_]{3,24}$/, "INVALID_USERNAME"),
  displayName: z.string().trim().min(2, "SHORT_NAME").max(32, "LONG_NAME"),
  password: z.string().min(8, "SHORT_PASSWORD").max(72, "LONG_PASSWORD"),
});
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID", details: parsed.error.flatten() }, { status: 400 });
  }
  const email = parsed.data.email.toLowerCase();
  const username = parsed.data.username.toLowerCase();
  const displayName = parsed.data.displayName.trim();
  const password = parsed.data.password;
  if (!(await rateLimit("auth-register:" + sha256(ip + ":" + email + ":" + username), 5, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  try {
    const [byEmail] = await db.select({ id: localAccounts.id })
      .from(localAccounts)
      .where(eq(localAccounts.email, email))
      .limit(1);
    if (byEmail) {
      return NextResponse.json({ error: "EMAIL_EXISTS" }, { status: 409 });
    }
    const [byUsername] = await db.select({ id: localAccounts.id })
      .from(localAccounts)
      .where(eq(localAccounts.username, username))
      .limit(1);
    if (byUsername) {
      return NextResponse.json({ error: "USERNAME_EXISTS" }, { status: 409 });
    }
    const userId = "local:" + randomUUID();
    const passwordHash = hashPassword(password);
    const [user] = await db.insert(users).values({
      id: userId,
      name: displayName,
      email,
      image: null,
      steamId: null,
      role: "user",
      premiumTier: "free",
      isPro: false,
      bonusVotes: 0,
      boosters: 0,
      autoVote: false,
    }).returning();
    if (!user) {
      return NextResponse.json({ error: "REGISTER_FAILED" }, { status: 500 });
    }
    await db.insert(localAccounts).values({
      userId: user.id,
      email,
      username,
      passwordHash,
    });
    await setSessionCookie({
      id: user.id,
      steamId: user.steamId ?? ("local:" + user.id),
      name: user.name ?? username,
      avatar: user.image ?? null,
      isPro: !!user.isPro,
    });
    return NextResponse.json({ ok: true, userId: user.id, username, displayName });
  } catch (e: any) {
    const msg = String(e?.message ?? e);
    if (msg.includes("unique") || msg.includes("23505")) {
      return NextResponse.json({ error: "CONFLICT" }, { status: 409 });
    }
    console.error("[auth-register]", e);
    return NextResponse.json({ error: "REGISTER_FAILED" }, { status: 500 });
  }
}