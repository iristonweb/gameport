import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const STEAM_OPENID = "https://steamcommunity.com/openid/login";
const OPENID_NS = "http://specs.openid.net/auth/2.0";
export const STEAM_STATE_COOKIE = "gp_steam_state";
const STATE_TTL_MS = 10 * 60 * 1000;

function authSecret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("Интеграция временно недоступна. Попробуй позже.");
  return s;
}

export function getSteamIdFromClaimedId(claimedId: string | null): string | null {
  if (!claimedId) return null;
  const m = claimedId.match(/^https:\/\/steamcommunity\.com\/openid\/id\/(7656119\d{10})$/);
  return m ? m[1] : null;
}

export function createSteamState(): string { return randomBytes(24).toString("hex"); }
function stateSignature(state: string): string { return createHmac("sha256", authSecret()).update(state).digest("base64url"); }
export function signSteamState(state: string): string { return state + "." + stateSignature(state); }
export function verifySteamState(signed: string | undefined): string | null {
  if (!signed) return null;
  const dot = signed.lastIndexOf(".");
  if (dot < 0) return null;
  const state = signed.slice(0, dot);
  const sig = signed.slice(dot + 1);
  const expected = stateSignature(state);
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return state;
}

export function buildSteamLoginUrl(returnTo: string, realm: string): string {
  const params = new URLSearchParams({
    "openid.ns": OPENID_NS,
    "openid.mode": "checkid_setup",
    "openid.return_to": returnTo,
    "openid.realm": realm,
    "openid.identity": OPENID_NS + "/identifier_select",
    "openid.claimed_id": OPENID_NS + "/identifier_select",
  });
  return STEAM_OPENID + "?" + params.toString();
}

export async function validateSteamAssertion(query: URLSearchParams, expectedOrigin: string): Promise<{ steamId: string } | { error: string }> {
  if (query.get("openid.ns") !== OPENID_NS) return { error: "bad_ns" };
  if (query.get("openid.mode") !== "id_res") return { error: "cancelled" };
  const claimed = query.get("openid.claimed_id") ?? "";
  if (claimed !== query.get("openid.identity")) return { error: "identity_mismatch" };
  const steamId = getSteamIdFromClaimedId(claimed);
  if (!steamId) return { error: "invalid_claimed_id" };

  const returnTo = query.get("openid.return_to");
  if (!returnTo) return { error: "missing_return_to" };
  let rt: URL;
  try { rt = new URL(returnTo); } catch { return { error: "bad_return_to" }; }
  const exp = new URL(expectedOrigin);
  if (rt.origin !== exp.origin) return { error: "return_to_mismatch" };
  if (!rt.pathname.startsWith("/api/auth/steam/callback")) return { error: "return_to_mismatch" };
  const realm = query.get("openid.realm");
  if (realm) { try { if (new URL(realm).origin !== exp.origin) return { error: "realm_mismatch" }; } catch { return { error: "realm_mismatch" }; } }

  const body = new URLSearchParams();
  for (const [k, v] of query.entries()) if (k.startsWith("openid.")) body.set(k, v);
  body.set("openid.mode", "check_authentication");

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(STEAM_OPENID, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      const text = await res.text();
      if (!res.ok) { console.error("[steam] check_authentication HTTP", res.status, text.slice(0, 300)); return { error: "steam_unreachable" }; }
      if (/(^|\r?\n)is_valid\s*:\s*true(\r?\n|$)/.test(text)) return { steamId };
      console.error("[steam] check_authentication raw:", JSON.stringify(text), "sent:", body.toString().slice(0, 600));
      if (attempt === 0) { await new Promise((r) => setTimeout(r, 400)); continue; }
      return { error: "assertion_invalid" };
    } catch (e) {
      console.error("[steam] check_authentication fetch error:", (e as Error).message);
      if (attempt === 0) { await new Promise((r) => setTimeout(r, 400)); continue; }
      return { error: "steam_unreachable" };
    }
  }
  return { error: "assertion_invalid" };
}

export type SteamProfile = { steamId: string; name: string; avatar: string | null };
export async function fetchSteamProfile(steamId: string): Promise<SteamProfile> {
  const apiKey = process.env.AUTH_STEAM_API_KEY;
  if (apiKey) {
    try {
      const url = "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=" + apiKey + "&steamids=" + steamId;
      const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10000) });
      if (res.ok) {
        const data = await res.json();
        const p = data?.response?.players?.[0];
        if (p?.steamid === steamId) return { steamId, name: p.personaname ?? ("Player " + steamId.slice(-4)), avatar: p.avatarfull ?? null };
      }
    } catch { /* fallback */ }
  }
  return { steamId, name: "Player " + steamId.slice(-4), avatar: null };
}

export function stateCookieOptions() {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", maxAge: STATE_TTL_MS / 1000, path: "/" };
}