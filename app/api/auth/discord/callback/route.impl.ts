import { NextRequest, NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { db } from "../../../../../packages/db/src/client";
import { users } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const BACK = "/dashboard/profile";
function redirectError(req: NextRequest, code: string) {
  return NextResponse.redirect(new URL(BACK + "?error=" + code, req.url));
}
export async function GET(req: NextRequest) {
  const session = await getCheckedSessionUser();
  if (!session) {
    return NextResponse.redirect(new URL("/login?next=" + encodeURIComponent(BACK), req.url));
  }
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const savedState = req.cookies.get("gp_discord_state")?.value;
  if (!code || !state || !savedState || state !== savedState) {
    return redirectError(req, "state_mismatch");
  }
  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  const redirectUri = process.env.DISCORD_REDIRECT_URI || new URL("/api/auth/discord/callback", req.url).toString();
  if (!clientId || !clientSecret) {
    return redirectError(req, "social_config");
  }
  try {
    const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
      }),
    });
    if (!tokenRes.ok) {
      return redirectError(req, "discord_oauth");
    }
    const token = (await tokenRes.json()) as { access_token?: string };
    if (!token.access_token) {
      return redirectError(req, "discord_oauth");
    }
    const userRes = await fetch("https://discord.com/api/users/@me", {
      headers: { Authorization: "Bearer " + token.access_token },
    });
    if (!userRes.ok) {
      return redirectError(req, "discord_oauth");
    }
    const du = (await userRes.json()) as { id?: string; username?: string; global_name?: string | null };
    const discordId = String(du.id ?? "").trim();
    if (!discordId) {
      return redirectError(req, "discord_oauth");
    }
    const [occupied] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.discordId, discordId), ne(users.id, session.id)))
      .limit(1);
    if (occupied) {
      return redirectError(req, "discord_already_bound");
    }
    const discordUsername = String(du.global_name ?? du.username ?? "").trim() || null;
    await db
      .update(users)
      .set({
        discordId,
        discordUsername,
        discordVerifiedAt: new Date(), discordLinked: true,
      })
      .where(eq(users.id, session.id));
    const res = NextResponse.redirect(new URL(BACK + "?discord=1", req.url));
    res.cookies.delete("gp_discord_state");
    return res;
  } catch {
    return redirectError(req, "discord_unreachable");
  }
}