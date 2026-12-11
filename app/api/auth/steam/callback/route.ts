import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { validateSteamAssertion, verifySteamState, fetchSteamProfile, STEAM_STATE_COOKIE } from "@/lib/auth/steam";
import { setSessionCookie, type SessionUser } from "@/lib/auth/session";
import { getRequestOrigin } from "@/lib/http/origin";
import { db } from "../../../../../packages/db/src/client";
import { users } from "../../../../../packages/db/src/schema";

function fail(origin: string, code: string) {
  const res = NextResponse.redirect(origin + "/login?error=" + code);
  res.cookies.delete(STEAM_STATE_COOKIE);
  res.cookies.delete("gp_auth_next");
  return res;
}

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req);
  const url = new URL(req.url);
  const cookieState = verifySteamState(req.cookies.get(STEAM_STATE_COOKIE)?.value);
  const queryState = url.searchParams.get("state");
  if (!cookieState || !queryState || cookieState !== queryState) return fail(origin, "state_mismatch");
  const result = await validateSteamAssertion(url.searchParams, origin);
  if ("error" in result) return fail(origin, result.error);
  const profile = await fetchSteamProfile(result.steamId);
  const userId = "steam:" + profile.steamId;
  let isPro = false;
  try {
    const existing = await db.select().from(users).where(eq(users.steamId, profile.steamId)).limit(1);
    if (existing.length > 0) {
      isPro = !!existing[0].isPro;
      await db.update(users).set({ name: profile.name, image: profile.avatar }).where(eq(users.id, existing[0].id));
    } else {
      await db.insert(users).values({ id: userId, steamId: profile.steamId, name: profile.name, image: profile.avatar });
    }
  } catch { return fail(origin, "db_unavailable"); }
  const sessionUser: SessionUser = { id: userId, steamId: profile.steamId, name: profile.name, avatar: profile.avatar, isPro };
  await setSessionCookie(sessionUser);
  const next = req.cookies.get("gp_auth_next")?.value;
  const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  const ok = NextResponse.redirect(origin + target);
  ok.cookies.delete(STEAM_STATE_COOKIE);
  ok.cookies.delete("gp_auth_next");
  return ok;
}