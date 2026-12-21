import { randomBytes, createHash } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { serverApiKeys } from "../../packages/db/src/schema";
import { extractApiKey } from "./api-key-format";
export function generateApiKey(): { plaintext: string; hash: string; prefix: string } {
  const raw = randomBytes(32).toString("hex");
  const plaintext = "gp_live_" + raw;
  const hash = createHash("sha256").update(plaintext).digest("hex");
  const prefix = "gp_live_" + raw.slice(0, 8);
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
export async function authenticateApiKey(
  authorization: string | null | undefined,
  apiKeyHeader?: string | null | undefined
): Promise<{ serverId: string; userId: string; prefix: string } | null> {
  const plaintext = extractApiKey(authorization, apiKeyHeader);
  if (!plaintext) return null;
  const hash = hashApiKey(plaintext);
  const row = await db
    .select()
    .from(serverApiKeys)
    .where(
      and(
        eq(serverApiKeys.keyHash, hash),
        eq(serverApiKeys.isActive, true),
        isNull(serverApiKeys.revokedAt)
      )
    )
    .limit(1);
  const r = row[0];
  return r ? { serverId: r.serverId, userId: r.userId, prefix: r.prefix } : null;
}
export async function verifyKey(
  header: string | null
): Promise<{ serverId: string; userId: string } | null> {
  const r = await authenticateApiKey(header, null);
  return r ? { serverId: r.serverId, userId: r.userId } : null;
}
export async function listKeys(userId: string, serverId?: string) {
  const conditions = [eq(serverApiKeys.userId, userId)];
  if (serverId) conditions.push(eq(serverApiKeys.serverId, serverId));
  return db
    .select({
      id: serverApiKeys.id,
      prefix: serverApiKeys.prefix,
      label: serverApiKeys.label,
      createdAt: serverApiKeys.createdAt,
      serverId: serverApiKeys.serverId,
    })
    .from(serverApiKeys)
    .where(and(...conditions));
}
export async function revokeKey(id: string, userId: string) {
  await db
    .update(serverApiKeys)
    .set({ isActive: false, revokedAt: new Date() })
    .where(and(eq(serverApiKeys.id, id), eq(serverApiKeys.userId, userId)));
}
