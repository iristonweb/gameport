import { eq, and, desc } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { db } from "../../packages/db/src/client";
import { serverClaims, users } from "../../packages/db/src/schema";
export async function createClaim(serverId: string, userId: string): Promise<{ challenge: string; claimId: string }> {
  const challenge = "GP-" + randomBytes(8).toString("hex").toUpperCase();
  const [row] = await db.insert(serverClaims).values({ serverId, userId, challengeToken: challenge, status: "pending" }).returning();
  return { challenge, claimId: row.id };
}
export async function getPendingClaim(serverId: string, userId: string) {
  const rows = await db.select().from(serverClaims).where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.userId, userId), eq(serverClaims.status, "pending"))).limit(1);
  return rows[0] ?? null;
}
export async function isOwnerOfServer(userId: string, serverId: string): Promise<boolean> {
  const rows = await db.select({ id: serverClaims.id }).from(serverClaims).where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.userId, userId), eq(serverClaims.status, "verified"))).limit(1);
  return rows.length > 0;
}
export async function verifyChallenge(serverId: string, userId: string): Promise<boolean> {
  const [verified] = await db.select({ id: serverClaims.id }).from(serverClaims)
    .where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.userId, userId), eq(serverClaims.status, "verified"))).limit(1);
  if (verified) return true;
  const [pending] = await db.select().from(serverClaims)
    .where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.userId, userId), eq(serverClaims.status, "pending"))).limit(1);
  if (!pending) return false;
  await db.update(serverClaims).set({ status: "verified", verifiedAt: new Date() }).where(eq(serverClaims.id, pending.id));
  await db.update(users).set({ role: "owner" }).where(and(eq(users.id, userId), eq(users.role, "user")));
  return true;
}
export async function listClaimsByUser(userId: string) {
  return db.select().from(serverClaims).where(eq(serverClaims.userId, userId)).orderBy(desc(serverClaims.createdAt));
}