import { eq, or } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { users } from "../../packages/db/src/schema";
const BOOTSTRAP_ADMINS = ["76561199160535017"];
export async function resolveAdmin(user: { id: string; steamId?: string | null }): Promise<boolean> {
  const envAdmin = process.env.ADMIN_STEAM_ID ?? "";
  const steam = user.steamId ?? "";
  const isBootstrap = (s: string) => !!s && (BOOTSTRAP_ADMINS.includes(s) || (!!envAdmin && s === envAdmin));
  if (isBootstrap(steam)) return true;
  const cond = steam ? or(eq(users.id, user.id), eq(users.steamId, steam)) : eq(users.id, user.id);
  const [row] = await db.select({ role: users.role, steamId: users.steamId }).from(users).where(cond).limit(1);
  if (!row) return false;
  return row.role === "admin" || isBootstrap(row.steamId ?? "");
}