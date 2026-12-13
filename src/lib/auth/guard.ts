import { NextResponse } from "next/server";
import { getSessionUser } from "./session";
type User = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>;
export type GuardResult =
  | { ok: true; user: User }
  | { ok: false; response: NextResponse };
export function isRealSteamId(steamId?: string | null): boolean {
  const s = String(steamId ?? "").trim();
  if (!s) return false;
  if (s.startsWith("local:")) return false;
  // SteamID64: 7656119 + 10 digits.
  return /^7656119\d{10}$/.test(s);
}
export async function requireRealSteam(): Promise<GuardResult> {
  const user = await getSessionUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "UNAUTHORIZED" },
        { status: 401 }
      ),
    };
  }
  if (!isRealSteamId(user.steamId)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "STEAM_BINDING_REQUIRED",
          message: "Привяжи Steam в кабинете: /dashboard/profile",
          bindUrl: "/dashboard/profile",
        },
        { status: 403 }
      ),
    };
  }
  return { ok: true, user };
}