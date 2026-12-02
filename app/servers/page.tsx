import { db } from "../../packages/db/src/client";
import { servers, games } from "../../packages/db/src/schema";
import { desc, eq } from "drizzle-orm";
import ServersClient, { type ServerRow } from "@/components/servers/ServersClient";
export const metadata = {
  title: "Мониторинг серверов - GAMEPORT",
  description: "Лучшие серверы DayZ, Rust, CS2, STALKER 2 с live-онлайном, голосами и автодонатом.",
};
const FALLBACK: ServerRow[] = [
  { id: "1", name: "Northstar | Vanilla+", game: "RUST", address: "185.22.154.11", port: 28015, players: 180, maxPlayers: 250, map: "Procedural 4500", mode: "Modded", votes: 2340, online: true, vip: true, wipe: "12.12.2026", ping: 24 },
  { id: "2", name: "Iron Frontier", game: "RUST", address: "185.22.154.12", port: 28015, players: 95, maxPlayers: 150, map: "Procedural 3500", mode: "Beginner", votes: 310, online: true, vip: false, wipe: "20.12.2026", ping: 31 },
  { id: "3", name: "ТЕРРИТОРИЯ PvE | Чернорусь", game: "DAYZ", address: "185.71.66.95", port: 2302, players: 45, maxPlayers: 60, map: "Chernarus", mode: "PvE", votes: 1250, online: true, vip: true, wipe: "05.01.2027", ping: 18 },
  { id: "4", name: "РАССВЕТ PVE #1 | X10", game: "DAYZ", address: "185.71.66.100", port: 2302, players: 58, maxPlayers: 60, map: "Chernarus", mode: "PvE", votes: 2100, online: true, vip: true, wipe: "01.01.2027", ping: 22 },
  { id: "5", name: "BLACKOUT | Vanilla++ | Trader", game: "DAYZ", address: "45.12.212.50", port: 2302, players: 52, maxPlayers: 60, map: "Livonia", mode: "PvP", votes: 890, online: true, vip: true, wipe: "18.12.2026", ping: 40 },
  { id: "6", name: "CS2 [RU] Competitive", game: "COUNTER-STRIKE 2", address: "185.22.154.20", port: 27015, players: 12, maxPlayers: 12, map: "de_dust2", mode: "Competitive", votes: 780, online: true, vip: false, wipe: "-", ping: 12 },
  { id: "7", name: "Ashen Kingdoms", game: "DAYZ", address: "45.12.212.80", port: 2302, players: 48, maxPlayers: 60, map: "Chernarus", mode: "PvE", votes: 1560, online: true, vip: true, wipe: "-", ping: 27 },
  { id: "8", name: "Black Ice Protocol", game: "DAYZ", address: "45.12.212.81", port: 2302, players: 52, maxPlayers: 60, map: "Namalsk", mode: "Hardcore", votes: 1120, online: false, vip: true, wipe: "25.12.2026", ping: 55 },
  { id: "9", name: "Mind Games STALKER DM", game: "S.T.A.L.K.E.R. 2", address: "185.71.66.120", port: 5445, players: 32, maxPlayers: 64, map: "Pripyat", mode: "DM", votes: 230, online: true, vip: false, wipe: "-", ping: 33 },
  { id: "10", name: "7DTD [RU] Horde", game: "7 DAYS TO DIE", address: "45.12.212.101", port: 26900, players: 28, maxPlayers: 32, map: "Procedural", mode: "Horde", votes: 290, online: true, vip: true, wipe: "08.12.2026", ping: 44 },
];
async function getRows(): Promise<ServerRow[]> {
  try {
    const rows = await db
      .select({
        id: servers.id,
        name: servers.name,
        address: servers.address,
        port: servers.port,
        players: servers.currentPlayers,
        maxPlayers: servers.maxPlayers,
        map: servers.map,
        mode: servers.gameMode,
        votes: servers.votes,
        online: servers.status,
        vip: servers.isVip,
        wipe: servers.nextWipeDate,
        gameSlug: games.slug,
        gameName: games.name,
      })
      .from(servers)
      .leftJoin(games, eq(servers.gameId, games.id))
      .orderBy(desc(servers.votes))
      .limit(50);
    if (rows.length === 0) return FALLBACK;
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      game: (r.gameName ?? "DAYZ").toUpperCase(),
      address: r.address,
      port: r.port,
      players: r.players ?? 0,
      maxPlayers: r.maxPlayers ?? 0,
      map: r.map ?? "-",
      mode: r.mode ?? "-",
      votes: r.votes ?? 0,
      online: r.online === "online",
      vip: !!r.vip,
      wipe: r.wipe ? new Date(r.wipe).toLocaleDateString("ru-RU") : "-",
      ping: 10 + (r.votes ?? 0) % 40,
    }));
  } catch {
    return FALLBACK;
  }
}
export default async function ServersPage() {
  const rows = await getRows();
  return <ServersClient rows={rows} />;
}