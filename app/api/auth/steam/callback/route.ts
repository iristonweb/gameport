import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { validateSteamAssertion, verifySteamState, fetchSteamProfile, STEAM_STATE_COOKIE } from "@/lib/auth/steam";
import { setSessionCookie, type SessionUser } from "@/lib/auth/session";
import { db } from "../../../../../packages/db/src/client";
import { users } from "../../../../../packages/db/src/schema";

function fail(siteUrl: string, code: string) {
  const res = NextResponse.redirect(`${siteUrl}/login?error=${code}`);
  res.cookies.delete(STEAM_STATE_COOKIE);
  res.cookies.delete("gp_auth_next");
  return res;
}

export async function GET(req: NextRequest) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const url = new URL(req.url);
  // 1. Проверка state против подделки запроса (CSRF)
  const cookieState = verifySteamState(req.cookies.get(STEAM_STATE_COOKIE)?.value);
  const queryState = url.searchParams.get("state");
  if (!cookieState || !queryState || cookieState !== queryState) {
    return fail(siteUrl, "state_mismatch");
  }
  // 2. Проверка подписи OpenID-assertion у Steam (check_authentication)
  const result = await validateSteamAssertion(url.searchParams);
  if ("error" in result) {
    return fail(siteUrl, result.error);
  }
  // 3. Профиль игрока
  const profile = await fetchSteamProfile(result.steamId);
  // 4. Upsert пользователя в БД (best-effort: логин не падает, если БД недоступна)
  const userId = `steam:${profile.steamId}`;
  try {
    const existing = await db.select().from(users).where(eq(users.steamId, profile.steamId)).limit(1);
    if (existing.length > 0) {
      await db.update(users)
        .set({ name: profile.name, image: profile.avatar })
        .where(eq(users.id, existing[0].id));
    } else {
      await db.insert(users).values({
        id: userId,
        steamId: profile.steamId,
        name: profile.name,
        image: profile.avatar,
      });
    }
  } catch {
    // БД недоступна — сессия всё равно будет создана из claims
  }
  const sessionUser: SessionUser = {
    id: userId,
    steamId: profile.steamId,
    name: profile.name,
    avatar: profile.avatar,
    isPro: false,
  };
  await setSessionCookie(sessionUser);
  const next = req.cookies.get("gp_auth_next")?.value;
  const target = next && next.startsWith("/") ? next : "/dashboard";
  const ok = NextResponse.redirect(`${siteUrl}${target}`);
  ok.cookies.delete(STEAM_STATE_COOKIE);
  ok.cookies.delete("gp_auth_next");
  return ok;
}
