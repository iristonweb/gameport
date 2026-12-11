import { NextRequest, NextResponse } from "next/server";
import { buildSteamLoginUrl, createSteamState, signSteamState, STEAM_STATE_COOKIE, stateCookieOptions } from "@/lib/auth/steam";
import { getRequestOrigin } from "@/lib/http/origin";

export const NEXT_COOKIE = "gp_auth_next";

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req);
  const state = createSteamState();
  const returnTo = origin + "/api/auth/steam/callback?state=" + state;
  const loginUrl = buildSteamLoginUrl(returnTo, origin + "/");
  const next = req.nextUrl.searchParams.get("next");
  const res = NextResponse.redirect(loginUrl);
  res.cookies.set(STEAM_STATE_COOKIE, signSteamState(state), stateCookieOptions());
  if (next && next.startsWith("/") && !next.startsWith("//")) res.cookies.set(NEXT_COOKIE, next, { ...stateCookieOptions(), httpOnly: true });
  return res;
}