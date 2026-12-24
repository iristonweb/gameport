import { NextRequest, NextResponse } from "next/server";
import { createHash, createHmac, timingSafeEqual } from "crypto";
import { and, eq, ne } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { db } from "../../../../../packages/db/src/client";
import { users } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function verifyTelegramHash(params: Record<string, string>, botToken: string): boolean {
  const hash = params.hash;
  if (!hash) return false;
  const secret = createHash("sha256").update(botToken).digest();
  const dataCheckString = Object.keys(params)
    .filter((k) => k !== "hash" && params[k] !== undefined && params[k] !== "")
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("\n");
  const expected = createHmac("sha256", secret).update(dataCheckString).digest();
  let received: Buffer;
  try {
    received = Buffer.from(hash, "hex");
  } catch {
    return false;
  }
  return expected.length === received.length && timingSafeEqual(expected, received);
}
export async function GET(req: NextRequest) {
  const session = await getCheckedSessionUser();
  const nextRaw = req.nextUrl.searchParams.get("next") || "/dashboard/profile";
  const next = nextRaw.startsWith("/dashboard/profile") ? nextRaw : "/dashboard/profile";
  if (!session) {
    return NextResponse.redirect(new URL("/login?next=/dashboard/profile", req.url));
  }
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) {
    return NextResponse.redirect(new URL(next + "?error=social_config", req.url));
  }
  const params: Record<string, string> = {};
  req.nextUrl.searchParams.forEach((v, k) => {
    params[k] = v;
  });
  if (!verifyTelegramHash(params, botToken)) {
    return NextResponse.redirect(new URL(next + "?error=telegram_hash", req.url));
  }
  const authDate = Number(params.auth_date ?? 0);
  if (!Number.isFinite(authDate) || Math.abs(Math.floor(Date.now() / 1000) - authDate) > 300) {
    return NextResponse.redirect(new URL(next + "?error=telegram_stale", req.url));
  }
  const telegramId = String(params.id ?? "").trim();
  if (!telegramId) {
    return NextResponse.redirect(new URL(next + "?error=telegram_oauth", req.url));
  }
  const [occupied] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.telegramId, telegramId), ne(users.id, session.id)))
    .limit(1);
  if (occupied) {
    return NextResponse.redirect(new URL(next + "?error=telegram_already_bound", req.url));
  }
  const telegramUsername = String(params.username ?? "").trim() || null;
  await db
    .update(users)
    .set({
      telegramId,
      telegramUsername,
      telegramVerifiedAt: new Date(), telegramLinked: true,
    })
    .where(eq(users.id, session.id));
  return NextResponse.redirect(new URL(next + "?telegram=1", req.url));
}