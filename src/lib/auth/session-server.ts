import { eq } from "drizzle-orm";
import { db } from "../../../packages/db/src/client";
import { users } from "../../../packages/db/src/schema";
import { getSessionUser, type SessionUser } from "./session";
export {
  SESSION_COOKIE,
  createSessionToken,
  verifySessionToken,
  setSessionCookie,
  clearSessionCookie,
  getSessionUser,
} from "./session";
export type { SessionUser } from "./session";
function secondsFromTimestamp(value: Date | number | string | null | undefined): number | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  const time = date.getTime();
  if (!Number.isFinite(time)) return null;
  return Math.floor(time / 1000);
}
export async function getCheckedSessionUser(): Promise<SessionUser | null> {
  const token = await getSessionUser();
  if (!token) return null;
  try {
    const [row] = await db
      .select({
        id: users.id,
        steamId: users.steamId,
        name: users.name,
        image: users.image,
        customImage: users.customImage,
        isPro: users.isPro,
        passwordChangedAt: users.passwordChangedAt,
      })
      .from(users)
      .where(eq(users.id, token.id))
      .limit(1);
    if (!row) return null;
    const changedAtSec = secondsFromTimestamp(row.passwordChangedAt);
    if (changedAtSec !== null) {
      const tokenIat = Number(token.iat ?? 0);
      if (!tokenIat || tokenIat < changedAtSec) return null;
    }
    return {
      id: row.id,
      steamId: row.steamId ?? token.steamId,
      name: row.name ?? token.name,
      avatar: row.customImage ?? row.image ?? token.avatar,
      isPro: Boolean(row.isPro),
      iat: token.iat,
    };
  } catch (error) {
    // Fail closed: if DB check fails, do not trust stale JWT.
    // eslint-disable-next-line no-console
    console.error("[auth] session DB check failed", error instanceof Error ? error.message : "unknown");
    return null;
  }
}