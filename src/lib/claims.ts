import { eq, and, desc } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { db } from "../../packages/db/src/client";
import { serverClaims, users, servers, games, projects } from "../../packages/db/src/schema";
import { probeA2s } from "./diag/a2s-probe";
import { probeSteamServerByName } from "./steam/probe";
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
/**
 * Single source of truth for server ownership.
 * 1) Project-first: owner of the project owns every server inside it.
 * 2) Verified claim: ownership proven by challenge token.
 * Pending claims and moderation submissions never grant ownership.
 */
export async function isOwnerOfServer(userId: string, serverId: string): Promise<boolean> {
  const srvRows = await db
    .select({ projectId: servers.projectId })
    .from(servers)
    .where(eq(servers.id, serverId))
    .limit(1);
  const srv = srvRows[0];
  if (!srv) return false;

  if (srv.projectId) {
    const projRows = await db
      .select({ ownerId: projects.ownerId })
      .from(projects)
      .where(eq(projects.id, srv.projectId))
      .limit(1);
    if (projRows[0]?.ownerId === userId) return true;
  }

  const claimed = await db
    .select({ id: serverClaims.id })
    .from(serverClaims)
    .where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.userId, userId), eq(serverClaims.status, "verified")))
    .limit(1);
  return claimed.length > 0;
}

/** All servers the user owns: inside own projects + verified claims. */
export async function listOwnedServerIds(userId: string): Promise<string[]> {
  const ids = new Set<string>();

  const inProjects = await db
    .select({ id: servers.id })
    .from(servers)
    .innerJoin(projects, eq(servers.projectId, projects.id))
    .where(eq(projects.ownerId, userId));
  for (const r of inProjects) ids.add(String(r.id));

  const claimed = await db
    .select({ serverId: serverClaims.serverId })
    .from(serverClaims)
    .where(and(eq(serverClaims.userId, userId), eq(serverClaims.status, "verified")));
  for (const r of claimed) ids.add(String(r.serverId));

  return Array.from(ids);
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
  const token = pending.challengeToken.toUpperCase();
  let matchedName: string | null = null;

  const steam = await probeSteamServerByName(
    String(row.s.address),
    Number(row.s.port),
    row.s.queryPort ? Number(row.s.queryPort) : null
  );
  if (steam.ok && steam.name) matchedName = steam.name;

  if (!matchedName) {
    const type = GD[String(row.g?.slug ?? "")];
    if (type) {
      const probe = await probeA2s({
        type,
        host: String(row.s.address),
        port: Number(row.s.queryPort ?? row.s.port),
        label: row.s.address + ":" + String(row.s.queryPort ?? row.s.port),
      }, 4000);
      if (probe.ok && probe.name) matchedName = probe.name;
    }
  }

  if (!matchedName) return false;
  if (!String(matchedName).toUpperCase().includes(token)) return false;
  await db.update(serverClaims).set({ status: "verified", verifiedAt: new Date() }).where(eq(serverClaims.id, pending.id));
  await db.update(users).set({ role: "owner" }).where(and(eq(users.id, userId), eq(users.role, "user")));
  return true;
}
export async function listClaimsByUser(userId: string) {
  return db.select().from(serverClaims).where(eq(serverClaims.userId, userId)).orderBy(desc(serverClaims.createdAt));
}
