import { eq, and, desc } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { db } from "../../packages/db/src/client";
import { serverClaims, users, servers, games } from "../../packages/db/src/schema";
import { probeA2s } from "./diag/a2s-probe";
const GD: Record<string, string> = {
  rust: "rust", dayz: "dayz", cs2: "csgo", csgo: "csgo", css: "css", cs16: "cs16",
  "7dtd": "7d2d", ark: "arkse", "project-zomboid": "projectzomboid", unturned: "unturned",
  valheim: "valheim", gmod: "garrysmod", tf2: "tf2", l4d2: "l4d2", squad: "squad",
  arma3: "arma3", insurgency: "insurgency", mordhau: "mordhau", nmrih: "nmrih",
  svencoop: "svencoop", zps: "zps", kf2: "killingfloor2", barotrauma: "barotrauma",
  spaceengineers: "spaceengineers", dst: "dontstarvetogether", starbound: "starbound",
  terraria: "terraria", factorio: "factorio", scum: "scum", conan: "conanexiles",
  hll: "hellletloose", rs2: "risingstorm2", ro2: "redorchestra2", blackmesa: "blackmesa",
};
export async function getPendingClaim(serverId: string, userId: string) {
  const rows = await db.select().from(serverClaims)
    .where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.userId, userId), eq(serverClaims.status, "pending")))
    .limit(1);
  return rows[0] ?? null;
}
export async function createClaim(serverId: string, userId: string): Promise<{ challenge: string; claimId: string }> {
  const existing = await getPendingClaim(serverId, userId);
  if (existing) return { challenge: existing.challengeToken, claimId: existing.id };
  const challenge = "GP-" + randomBytes(8).toString("hex").toUpperCase();
  try {
    const [row] = await db.insert(serverClaims)
      .values({ serverId, userId, challengeToken: challenge, status: "pending" })
      .returning();
    return { challenge, claimId: row.id };
  } catch {
    const again = await getPendingClaim(serverId, userId);
    if (again) return { challenge: again.challengeToken, claimId: again.id };
    throw new Error("CLAIM_CREATE_FAILED");
  }
}
export async function isOwnerOfServer(userId: string, serverId: string): Promise<boolean> {
  const rows = await db.select({ id: serverClaims.id }).from(serverClaims)
    .where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.userId, userId), eq(serverClaims.status, "verified")))
    .limit(1);
  return rows.length > 0;
}
/**
 * Real ownership proof: the challenge token must be present in the live
 * A2S hostname of the server. Never grants ownership without a probe hit.
 */
export async function verifyChallenge(serverId: string, userId: string): Promise<boolean> {
  const [verified] = await db.select({ id: serverClaims.id }).from(serverClaims)
    .where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.userId, userId), eq(serverClaims.status, "verified")))
    .limit(1);
  if (verified) return true;
  const pending = await getPendingClaim(serverId, userId);
  if (!pending) return false;
  const [row] = await db.select({ s: servers, g: games }).from(servers)
    .leftJoin(games, eq(servers.gameId, games.id))
    .where(eq(servers.id, serverId))
    .limit(1);
  if (!row) return false;
  const type = GD[String(row.g?.slug ?? "")];
  if (!type) return false;
  const probe = await probeA2s({
    type,
    host: String(row.s.address),
    port: Number(row.s.queryPort ?? row.s.port),
    label: row.s.address + ":" + String(row.s.queryPort ?? row.s.port),
  }, 4000);
  if (!probe.ok || !probe.name) return false;
  if (!String(probe.name).toUpperCase().includes(pending.challengeToken.toUpperCase())) return false;
  await db.update(serverClaims).set({ status: "verified", verifiedAt: new Date() }).where(eq(serverClaims.id, pending.id));
  await db.update(users).set({ role: "owner" }).where(and(eq(users.id, userId), eq(users.role, "user")));
  return true;
}
export async function listClaimsByUser(userId: string) {
  return db.select().from(serverClaims).where(eq(serverClaims.userId, userId)).orderBy(desc(serverClaims.createdAt));
}
