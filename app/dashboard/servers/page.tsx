export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { desc, eq, inArray } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { db } from "../../../packages/db/src/client";
import { serverClaims, servers, games, projects } from "../../../packages/db/src/schema";
import ServersClient, { type ServerRow } from "@/components/dashboard/ServersClient";

export const metadata = { title: "ои серверы - GAMEPORT" };

export default async function ServersPage() {
  const user = await getCheckedSessionUser();
  if (!user) redirect("/login?next=/dashboard/servers");

  let rows: ServerRow[] = [];
  try {
    const claims = await db
      .select({ serverId: serverClaims.serverId })
      .from(serverClaims)
      .where(eq(serverClaims.userId, user.id));
    const ids = claims.map((c) => c.serverId);

    if (ids.length > 0) {
      const srvs = await db
        .select({
          id: servers.id,
          name: servers.name,
          address: servers.address,
          port: servers.port,
          status: servers.status,
          currentPlayers: servers.currentPlayers,
          maxPlayers: servers.maxPlayers,
          votes: servers.votes,
          isVip: servers.isVip,
          gameId: servers.gameId,
          projectId: servers.projectId,
        })
        .from(servers)
        .where(inArray(servers.id, ids))
        .orderBy(desc(servers.createdAt));

      const gameIds = Array.from(new Set(srvs.map((s) => s.gameId).filter(Boolean)));
      const gamesMap = new Map<string, string>();
      if (gameIds.length > 0) {
        const gs = await db
          .select({ id: games.id, name: games.name })
          .from(games)
          .where(inArray(games.id, gameIds));
        gs.forEach((g) => gamesMap.set(g.id, g.name));
      }

      const projectIds = Array.from(new Set(srvs.map((s) => s.projectId).filter(Boolean)));
      const projectsMap = new Map<string, string>();
      if (projectIds.length > 0) {
        const ps = await db
          .select({ id: projects.id, name: projects.name })
          .from(projects)
          .where(inArray(projects.id, projectIds));
        ps.forEach((p) => projectsMap.set(p.id, p.name));
      }

      rows = srvs.map((s) => ({
        id: s.id,
        name: s.name,
        address: s.address,
        port: s.port,
        status: s.status as "online" | "offline" | "maintenance",
        currentPlayers: s.currentPlayers ?? 0,
        maxPlayers: s.maxPlayers ?? 0,
        votes: s.votes ?? 0,
        isVip: s.isVip ?? false,
        gameName: s.gameId ? gamesMap.get(s.gameId) ?? null : null,
        projectName: s.projectId ? projectsMap.get(s.projectId) ?? null : null,
      }));
    }
  } catch {}

  return <ServersClient servers={rows} />;
}