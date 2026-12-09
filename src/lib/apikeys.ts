import { randomBytes, createHash } from "node:crypto";
import { eq, and, isNull } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { serverApiKeys } from "../../packages/db/src/schema";
export function generateApiKey(): { plaintext: string; hash: string; prefix: string } {
  const raw = randomBytes(32).toString("hex");
  const plaintext = `gp_live_${raw}`;
  const hash = createHash("sha256").update(plaintext).digest("hex");
  const prefix = `gp_live_${raw.slice(0, 8)}`;
  return { plaintext, hash, prefix };
}
export function hashApiKey(plaintext: string): string {
  return createHash("sha256").update(plaintext).digest("hex");
}
export async function createKey(serverId: string, userId: string, label = "default") {
  const { plaintext, hash, prefix } = generateApiKey();
  await db.insert(serverApiKeys).values({ serverId, userId, keyHash: hash, prefix, label });
  return { plaintext, prefix };
}
export async function verifyKey(header: string | null): Promise<{ serverId: string; userId: string } | null> {
  if (!header) return null;
  const m = header.match(/^Bearer\s+(gp_live_[a-f0-9]+)$/i);
  if (!m) return null;
  const hash = hashApiKey(m[1]);
  const row = await db.select().from(serverApiKeys)
    .where(and(eq(serverApiKeys.keyHash, hash), eq(serverApiKeys.isActive, true), isNull(serverApiKeys.revokedAt)))
    .limit(1);
  return row[0] ? { serverId: row[0].serverId, userId: row[0].userId } : null;
}
export async function listKeys(userId: string, serverId?: string) {
  const q = db.select({ id: serverApiKeys.id, prefix: serverApiKeys.prefix, label: serverApiKeys.label, createdAt: serverApiKeys.createdAt, serverId: serverApiKeys.serverId })
    .from(serverApiKeys).where(eq(serverApiKeys.userId, userId));
  return q;
}
export async function revokeKey(id: string, userId: string) {
  await db.update(serverApiKeys).set({ isActive: false, revokedAt: new Date() })
    .where(and(eq(serverApiKeys.id, id), eq(serverApiKeys.userId, userId)));
}