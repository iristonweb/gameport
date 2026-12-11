import { randomBytes, createHash } from "node:crypto";
import { eq, and } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { serverClaims, servers, users } from "../../packages/db/src/schema";
export function generateChallenge(): string {
  return "GP" + randomBytes(6).toString("hex").toUpperCase();
}
export async function createClaim(serverId: string, userId: string): Promise<{ challenge: string; claimId: string }> {
  await db.delete(serverClaims).where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.userId, userId), eq(serverClaims.status, "pending")));
  const challenge = generateChallenge();
  const [c] = await db.insert(serverClaims).values({ serverId, userId, challengeToken: challenge }).returning();
  return { challenge, claimId: c.id };
}
export async function verifyChallenge(serverId: string): Promise<boolean> {
  const claims = await db.select().from(serverClaims).where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.status, "pending"))).limit(5);
  if (claims.length === 0) return false;
  const srv = (await db.select().from(servers).where(eq(servers.id, serverId)).limit(1))[0];
  if (!srv) return false;
  const haystack = `${srv.name} ${srv.map ?? ""} ${srv.gameMode ?? ""} ${srv.description ?? ""}`.toLowerCase();
  for (const c of claims) {
    if (haystack.includes(c.challengeToken.toLowerCase())) {
      await db.update(serverClaims).set({ status: "verified", verifiedAt: new Date() }).where(eq(serverClaims.id, c.id));
      await db.update(servers).set({ projectId: (await ensureProjectForOwner(c.userId)).id }).where(eq(servers.id, serverId));
      await db.update(users).set({ role: 'owner' }).where(and(eq(users.id, c.userId), eq(users.role, 'user')));
      return true;
    }
  }
  return false;
}
async function ensureProjectForOwner(userId: string) {
  const { projects } = await import("../../packages/db/src/schema");
  const existing = await db.select().from(projects).where(eq(projects.ownerId, userId)).limit(1);
  if (existing.length > 0) return existing[0];
  const [p] = await db.insert(projects).values({
    slug: `owner-${userId.slice(-8)}`,
    name: "Мой проект",
    ownerId: userId,
    isVerified: false,
  }).returning();
  return p;
}
export async function isOwnerOfServer(userId: string, serverId: string): Promise<boolean> {
  const verified = await db.select().from(serverClaims)
    .where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.userId, userId), eq(serverClaims.status, "verified")))
    .limit(1);
  return verified.length > 0;
}