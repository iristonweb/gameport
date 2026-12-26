import { NextRequest, NextResponse } from "next/server";
import { createHash, createHmac, timingSafeEqual } from "crypto";
import { and, eq, ne } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { db } from "../../../../../packages/db/src/client";
import { users } from "../../../../../packages/db/src/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BASE = "/dashboard/profile";

const TELEGRAM_KEYS = [
  "auth_date",
  "first_name",
  "hash",
  "id",
  "last_name",
  "photo_url",
  "username",
];

function safeNext(nextRaw: string | null): string {
  if (!nextRaw) return BASE;
  try {
    const u = new URL(nextRaw, "http://local.internal");
    if (u.pathname.startsWith("/dashboard/profile")) {
      return u.pathname + u.search;
    }
  } catch {}
  return BASE;
}

function appendQuery(origin: string, baseUrl: string, params: Record<string, string>): string {
  const url = new URL(baseUrl, origin);
  for (const key of Object.keys(params)) {
    const value = String(params[key] ?? "").trim();
    if (value) url.searchParams.set(key, value);
  }
  return url.toString();
}

function verifyTelegramHash(params: Record<string, string>, botToken: string): boolean {
  const hash = params.hash;
  if (!hash) return false;

  const secret = createHash("sha256").update(botToken).digest();

  const dataCheckString = Object.keys(params)
    .filter((k) => {
      return (
        k !== "hash" &&
        TELEGRAM_KEYS.includes(k) &&
        params[k] !== undefined &&
        params[k] !== ""
      );
    })
    .sort()
    .map((k) => k + "=" + params[k])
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
  const nextBase = safeNext(req.nextUrl.searchParams.get("next"));
  const origin = req.nextUrl.origin;

  if (!session) {
    return NextResponse.redirect(
      new URL("/login?next=" + encodeURIComponent(nextBase), origin)
    );
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) {
    return NextResponse.redirect(
      appendQuery(origin, nextBase, { error: "social_config" })
    );
  }

  const params: Record<string, string> = {};
  req.nextUrl.searchParams.forEach((value, key) => {
    if (TELEGRAM_KEYS.includes(key)) params[key] = value;
  });

  if (!verifyTelegramHash(params, botToken)) {
    return NextResponse.redirect(
      appendQuery(origin, nextBase, { error: "telegram_hash" })
    );
  }

  const authDate = Number(params.auth_date ?? 0);
  if (!Number.isFinite(authDate) || Math.abs(Math.floor(Date.now() / 1000) - authDate) > 300) {
    return NextResponse.redirect(
      appendQuery(origin, nextBase, { error: "telegram_stale" })
    );
  }

  const telegramId = String(params.id ?? "").trim();
  if (!telegramId) {
    return NextResponse.redirect(
      appendQuery(origin, nextBase, { error: "telegram_oauth" })
    );
  }

  try {
    const [occupied] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.telegramId, telegramId), ne(users.id, session.id)))
      .limit(1);

    if (occupied) {
      return NextResponse.redirect(
        appendQuery(origin, nextBase, { error: "telegram_already_bound" })
      );
    }

    const telegramUsername = String(params.username ?? "").trim() || null;

    await db
      .update(users)
      .set({
        telegramId,
        telegramUsername,
        telegramVerifiedAt: new Date(),
        telegramLinked: true,
      })
      .where(eq(users.id, session.id));

    return NextResponse.redirect(
      appendQuery(origin, nextBase, { telegram: "1" })
    );
  } catch {
    return NextResponse.redirect(
      appendQuery(origin, nextBase, { error: "telegram_bind_failed" })
    );
  }
}