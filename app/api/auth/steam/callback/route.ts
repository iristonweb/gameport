import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { validateSteamAssertion, verifySteamState, fetchSteamProfile, STEAM_STATE_COOKIE } from "@/lib/auth/steam";
import { setSessionCookie, getSessionUser, type SessionUser } from "@/lib/auth/session";
import { getRequestOrigin } from "@/lib/http/origin";
import { db } from "../../../../../packages/db/src/client";
import { users } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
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
  if (!cookieState || !queryState || cookieState !== queryState) {
    return fail(origin, "state_mismatch");
  }
  const result = await validateSteamAssertion(url.searchParams, origin);
  if ("error" in result) {
    return fail(origin, result.error);
  }
  const profile = await fetchSteamProfile(result.steamId);
  const current = await getSessionUser();
  const isLocalSession =
    !!current && (!current.steamId || String(current.steamId).startsWith("local:"));
  try {
    if (isLocalSession && current) {
      const [existingSteamUser] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.steamId, profile.steamId))
        .limit(1);
      if (existingSteamUser && existingSteamUser.id !== current.id) {
        return fail(origin, "steam_already_bound");
      }
      const [updated] = await db
        .update(users)
        .set({
          steamId: profile.steamId,
          name: profile.name,
          image: profile.avatar,
        })
        .where(eq(users.id, current.id))
        .returning();
      if (!updated) {
        return fail(origin, "db_unavailable");
      }
      const sessionUser: SessionUser = {
        id: updated.id,
        steamId: updated.steamId ?? profile.steamId,
        name: updated.name ?? profile.name,
        avatar: updated.image ?? profile.avatar,
        isPro: !!updated.isPro,
      };
      await setSessionCookie(sessionUser);
      const ok = NextResponse.redirect(origin + "/dashboard/profile?bound=1");
      ok.cookies.delete(STEAM_STATE_COOKIE);
      ok.cookies.delete("gp_auth_next");
      return ok;
    }
    const userId = "steam:" + profile.steamId;
    let isPro = false;
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.steamId, profile.steamId))
      .limit(1);
    if (existing.length > 0) {
      isPro = !!existing[0].isPro;
      await db
        .update(users)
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
    const sessionUser: SessionUser = {
      id: existing[0]?.id ?? userId,
      steamId: profile.steamId,
      name: profile.name,
      avatar: profile.avatar,
      isPro,
    };
    await setSessionCookie(sessionUser);
    const next = req.cookies.get("gp_auth_next")?.value;
    const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
    const ok = NextResponse.redirect(origin + target);
    ok.cookies.delete(STEAM_STATE_COOKIE);
    ok.cookies.delete("gp_auth_next");
    return ok;
  } catch (e) {
    console.error("[steam-callback]", e);
    return fail(origin, "db_unavailable");
  }
}