import { db } from "../../packages/db/src/client";
import { servers, games } from "../../packages/db/src/schema";
import { desc, eq } from "drizzle-orm";
import ServersClient, { type ServerRow } from "@/components/servers/ServersClient";
export const metadata = { title: "Мониторинг серверов - GAMEPORT", description: "Live-онлайн, пинг и история серверов DayZ, Rust, CS2 и других." };
export const revalidate = 60;
async function getRows(): Promise<ServerRow[]> {
  try {
    const rows = await db
      .select({
        id: servers.id, name: servers.name, address: servers.address, port: servers.port,
        players: servers.currentPlayers, maxPlayers: servers.maxPlayers, map: servers.map,
        mode: servers.gameMode, votes: servers.votes, online: servers.status, vip: servers.isVip,
        wipe: servers.nextWipeDate, ping: servers.pingMs, logo: servers.logo, banner: servers.banner,
        gameName: games.name,
      })
      .from(servers).leftJoin(games, eq(servers.gameId, games.id))
      .orderBy(desc(servers.isVip), desc(servers.currentPlayers), desc(servers.votes))
      .limit(200);
    return rows.map((r) => ({
      id: r.id, name: r.name, game: (r.gameName ?? "Игра").toUpperCase(), address: r.address, port: r.port,
      players: r.players ?? 0, maxPlayers: r.maxPlayers ?? 0, map: r.map ?? "-", mode: r.mode ?? "-",
      votes: r.votes ?? 0, online: r.online === "online", vip: !!r.vip,
      wipe: r.wipe ? new Date(r.wipe).toLocaleDateString("ru-RU") : "-",
      ping: r.ping ?? null, logo: r.logo ?? null, banner: r.banner ?? null,
    }));
  } catch { return []; }
}
export default async function ServersPage() { return <ServersClient rows={await getRows()} />; }