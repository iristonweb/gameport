import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
export const SESSION_COOKIE = "gp_session";
const SESSION_DAYS = 7;
export type SessionUser = {
  id: string;
  steamId: string;
  name: string;
  avatar: string | null;
  isPro: boolean;
  iat?: number;
};
function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("Интеграция временно недоступна. Попробуй позже.");
  return new TextEncoder().encode(secret);
}
export async function createSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({ steamId: user.steamId, name: user.name, avatar: user.avatar, isPro: user.isPro })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setIssuer("gameport")
    .setAudience("gameport-web")
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());
}
export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), { issuer: "gameport", audience: "gameport-web" });
    if (!payload.sub || !payload.steamId) return null;
    return {
      id: payload.sub,
      steamId: String(payload.steamId),
      name: String(payload.name ?? "Игрок"),
      avatar: (payload.avatar as string | null) ?? null,
      isPro: Boolean(payload.isPro),
      iat: Number(payload.iat ?? 0),
    };
  } catch {
    return null;
  }
}
export async function setSessionCookie(user: SessionUser) {
  const token = await createSessionToken(user);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
    path: "/",
  });
}
export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}