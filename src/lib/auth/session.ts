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
};

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    // fallback для локальной разработки без .env — НЕ для продакшена
    return new TextEncoder().encode("gameport-dev-secret-change-me");
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({ steamId: user.steamId, name: user.name, avatar: user.avatar, isPro: user.isPro })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (!payload.sub || !payload.steamId) return null;
    return {
      id: payload.sub,
      steamId: String(payload.steamId),
      name: String(payload.name ?? "Выживший"),
      avatar: (payload.avatar as string | null) ?? null,
      isPro: Boolean(payload.isPro),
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

/** Читает сессию из cookie. Без обращения к БД — только JWT. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}
