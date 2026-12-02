import { createHmac, randomBytes, timingSafeEqual } from "crypto";

const STEAM_OPENID = "https://steamcommunity.com/openid/login";
export const STEAM_STATE_COOKIE = "gp_steam_state";
const STATE_TTL_MS = 10 * 60 * 1000;

export function getSteamIdFromClaimedId(claimedId: string | null): string | null {
  if (!claimedId) return null;
  const m = claimedId.match(/^https?:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/);
  return m ? m[1] : null;
}

export function createSteamState(): string {
  return randomBytes(24).toString("hex");
}

function stateSignature(state: string): string {
  const secret = process.env.AUTH_SECRET ?? "gameport-dev-secret-change-me";
  return createHmac("sha256", secret).update(state).digest("base64url");
}

export function signSteamState(state: string): string {
  return `${state}.${stateSignature(state)}`;
}

export function verifySteamState(signed: string | undefined): string | null {
  if (!signed) return null;
  const dot = signed.lastIndexOf(".");
  if (dot < 0) return null;
  const state = signed.slice(0, dot);
  const sig = signed.slice(dot + 1);
  const expected = stateSignature(state);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return state;
}

export function buildSteamLoginUrl(returnTo: string, realm: string, state: string): string {
  const params = new URLSearchParams({
    "openid.ns": "http://specs.openid.net/auth/2.0",
    "openid.mode": "checkid_setup",
    "openid.return_to": returnTo,
    "openid.realm": realm,
    "openid.identity": "http://specs.openid.net/auth/2.0/identifier_select",
    "openid.claimed_id": "http://specs.openid.net/auth/2.0/identifier_select",
  });
  return `${STEAM_OPENID}?${params.toString()}`;
}

/**
 * Проверяет OpenID-assertion от Steam через check_authentication
 * (обязательный шаг протокола — защита от подделки ответа).
 */
export async function validateSteamAssertion(query: URLSearchParams): Promise<{ steamId: string } | { error: string }> {
  if (query.get("openid.mode") !== "id_res") {
    return { error: "cancelled" };
  }
  const steamId = getSteamIdFromClaimedId(query.get("openid.claimed_id"));
  if (!steamId) {
    return { error: "invalid_claimed_id" };
  }
  const body = new URLSearchParams();
  for (const [k, v] of query.entries()) {
    if (k.startsWith("openid.")) body.set(k, v);
  }
  body.set("openid.mode", "check_authentication");
  try {
    const res = await fetch(STEAM_OPENID, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      cache: "no-store",
    });
    const text = await res.text();
    const parsed = new URLSearchParams(text);
    const isValid = parsed.get("is_valid") === "true";
    if (!isValid) return { error: "assertion_invalid" };
    return { steamId };
  } catch {
    return { error: "steam_unreachable" };
  }
}

export type SteamProfile = { steamId: string; name: string; avatar: string | null };

/** Профиль через WebAPI. Без ключа — ник из SteamID и аватар-заглушка. */
export async function fetchSteamProfile(steamId: string): Promise<SteamProfile> {
  const apiKey = process.env.AUTH_STEAM_API_KEY;
  if (apiKey) {
    try {
      const url = `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=${apiKey}&steamids=${steamId}`;
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();
      const p = data?.response?.players?.[0];
      if (p) {
        return { steamId, name: p.personaname ?? `Игрок ${steamId}`, avatar: p.avatarfull ?? null };
      }
    } catch {
      // fallback ниже
    }
  }
  return { steamId, name: `Выживший ${steamId.slice(-4)}`, avatar: null };
}

export function stateCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    maxAge: STATE_TTL_MS / 1000,
    path: "/",
  };
}
