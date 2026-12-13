import { eq } from "drizzle-orm";
import { db } from "../../../packages/db/src/client";
import { users } from "../../../packages/db/src/schema";
import { getSessionUser, type SessionUser } from "./session";
export {
  SESSION_COOKIE, createSessionToken, verifySessionToken,
  setSessionCookie, clearSessionCookie, getSessionUser,
} from "./session";
export type { SessionUser } from "./session";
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
        isPro: users.isPro,
      })
      .from(users)
      .where(eq(users.id, token.id))
      .limit(1);
    if (!row) return null;
    // Defensive: optional columns may not exist in older deployments
    let customImage: string | null = null;
    let passwordChangedAt: Date | null = null;
    try {
      const [extra] = await db
        .select({
          customImage: (users as any).customImage,
          passwordChangedAt: (users as any).passwordChangedAt,
        })
        .from(users)
        .where(eq(users.id, token.id))
        .limit(1);
      customImage = extra?.customImage ?? null;
      passwordChangedAt = extra?.passwordChangedAt ?? null;
    } catch {
      // Columns not yet migrated - use token values
    }
    if (passwordChangedAt) {
      const changedAtSec = Math.floor(passwordChangedAt.getTime() / 1000);
      const tokenIat = Number(token.iat ?? 0);
      if (!tokenIat || tokenIat < changedAtSec) return null;
    }
    return {
      id: row.id,
      steamId: row.steamId ?? token.steamId,
      name: row.name ?? token.name,
      avatar: customImage ?? row.image ?? token.avatar,
      isPro: Boolean(row.isPro),
      iat: token.iat,
    };
  } catch {
    // DB unreachable or schema mismatch - fall back to token-only
    return token;
  }
}