import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const BACK = "/dashboard/profile";
export async function GET(req: NextRequest) {
  const session = await getCheckedSessionUser();
  if (!session) {
    return NextResponse.redirect(new URL("/login?next=" + encodeURIComponent(BACK), req.url));
  }
  const clientId = process.env.DISCORD_CLIENT_ID;
  const redirectUri = process.env.DISCORD_REDIRECT_URI || new URL("/api/auth/discord/callback", req.nextUrl.origin).toString();
  if (!clientId) {
    return NextResponse.redirect(new URL(BACK + "?error=social_config", req.url));
  }
  const state = randomBytes(24).toString("hex");
  const url = new URL("https://discord.com/oauth2/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", "identify");
  url.searchParams.set("state", state);
  const res = NextResponse.redirect(url);
  res.cookies.set("gp_discord_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/",
  });
  return res;
}