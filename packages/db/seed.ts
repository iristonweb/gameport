import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { eq, inArray, sql } from "drizzle-orm";
import * as schema from "./schema";
import * as dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const sqlClient = neon(process.env.DATABASE_URL!);
const db = drizzle(sqlClient, { schema });

type GameSeed = typeof schema.games.$inferInsert;
type ServerSeed = Omit<typeof schema.servers.$inferInsert, "gameId">;
type WipeType = "full" | "map" | "blueprint";

const gamesSeed: GameSeed[] = [
  {
    slug: "rust",
    name: "Rust",
    shortName: "RUST",
    coverUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/252490/header.jpg",
    tags: ["Survival", "PvP", "Open World"],
    isActive: true,
  },
  {
    slug: "cs2",
    name: "Counter-Strike 2",
    shortName: "CS2",
    coverUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/730/header.jpg",
    tags: ["Shooter", "Competitive", "Esports"],
    isActive: true,
  },
  {
    slug: "minecraft",
    name: "Minecraft",
    shortName: "MC",
    coverUrl: "https://www.minecraft.net/content/dam/games/minecraft/key-art/Minecraft-keyart.jpg",
    tags: ["Sandbox", "Survival", "Modded"],
    isActive: true,
  },
  {
    slug: "gta5",
    name: "GTA V",
    shortName: "GTA",
    coverUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/271590/header.jpg",
    tags: ["RP", "Open World", "Multiplayer"],
    isActive: true,
  },
  {
    slug: "ark",
    name: "ARK: Survival Evolved",
    shortName: "ARK",
    coverUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/346110/header.jpg",
    tags: ["Dinosaurs", "Survival", "Co-op"],
    isActive: true,
  },
  {
    slug: "dayz",
    name: "DayZ",
    shortName: "DayZ",
    coverUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/221100/header.jpg",
    tags: ["Zombies", "Survival", "Hardcore"],
    isActive: true,
  },
  {
    slug: "squad",
    name: "Squad",
    shortName: "SQUAD",
    coverUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/393380/header.jpg",
    tags: ["Tactical", "FPS", "Teamwork"],
    isActive: true,
  },
];

const serverTemplates: Record<string, ServerSeed[]> = {
  rust: [
    {
      name: "[RU] GAMEPORT | MAX 3 | X5 | КИТ-СТАРТ",
      ip: "185.189.255.10",
      port: 28015,
      queryPort: 28016,
      status: "online",
      players: 142,
      maxPlayers: 200,
      currentMap: "Procedural Map",
      isVip: true,
    },
    {
      name: "[RU] GAMEPORT | SOLO/DUO | NO CLAN",
      ip: "185.189.255.11",
      port: 28025,
      queryPort: 28026,
      status: "online",
      players: 89,
      maxPlayers: 150,
      currentMap: "Barren",
      isVip: true,
    },
  ],
  cs2: [
    {
      name: "[EU] GAMEPORT | FACEIT 5E | COMPETITIVE",
      ip: "185.189.255.20",
      port: 27015,
      queryPort: 27016,
      status: "online",
      players: 64,
      maxPlayers: 64,
      currentMap: "de_mirage",
      isVip: true,
    },
    {
      name: "[RU] GAMEPORT | RETAKE | WARMUP",
      ip: "185.189.255.21",
      port: 27025,
      queryPort: 27026,
      status: "online",
      players: 18,
      maxPlayers: 32,
      currentMap: "de_dust2",
      isVip: false,
    },
  ],
  minecraft: [
    {
      name: "[RU] GAMEPORT | SURVIVAL | BEDWARS",
      ip: "185.189.255.30",
      port: 25565,
      queryPort: 25565,
      status: "online",
      players: 120,
      maxPlayers: 300,
      currentMap: "Survival World",
      isVip: true,
    },
    {
      name: "[RU] GAMEPORT | SKYBLOCK | SEASONS",
      ip: "185.189.255.31",
      port: 25575,
      queryPort: 25575,
      status: "online",
      players: 76,
      maxPlayers: 200,
      currentMap: "SkyBlock",
      isVip: false,
    },
  ],
  gta5: [
    {
      name: "[RU] GAMEPORT | FiveM RP | HARD CORE",
      ip: "185.189.255.40",
      port: 30120,
      queryPort: 30121,
      status: "online",
      players: 128,
      maxPlayers: 128,
      currentMap: "Los Santos",
      isVip: true,
    },
    {
      name: "[RU] GAMEPORT | Racing | Freemode",
      ip: "185.189.255.41",
      port: 30220,
      queryPort: 30221,
      status: "online",
      players: 42,
      maxPlayers: 100,
      currentMap: "Blaine County",
      isVip: false,
    },
  ],
  ark: [
    {
      name: "[RU] GAMEPORT | THE ISLAND | X3",
      ip: "185.189.255.50",
      port: 7777,
      queryPort: 27016,
      status: "online",
      players: 54,
      maxPlayers: 70,
      currentMap: "The Island",
      isVip: true,
    },
    {
      name: "[RU] GAMEPORT | RAGNAROK | PVP",
      ip: "185.189.255.51",
      port: 7787,
      queryPort: 27026,
      status: "online",
      players: 31,
      maxPlayers: 70,
      currentMap: "Ragnarok",
      isVip: false,
    },
  ],
  dayz: [
    {
      name: "[EU] GAMEPORT | DAYZ | 2x | VANILLA",
      ip: "185.189.255.60",
      port: 2302,
      queryPort: 27016,
      status: "online",
      players: 48,
      maxPlayers: 60,
      currentMap: "Chernarus",
      isVip: true,
    },
    {
      name: "[RU] GAMEPORT | DAYZ | MODDED | Livonia",
      ip: "185.189.255.61",
      port: 2312,
      queryPort: 27026,
      status: "online",
      players: 29,
      maxPlayers: 50,
      currentMap: "Livonia",
      isVip: false,
    },
  ],
  squad: [
    {
      name: "[EU] GAMEPORT | SQUAD | 50v50",
      ip: "185.189.255.70",
      port: 7787,
      queryPort: 27016,
      status: "online",
      players: 62,
      maxPlayers: 100,
      currentMap: "Narva",
      isVip: true,
    },
    {
      name: "[RU] GAMEPORT | SQUAD | TUTORIAL",
      ip: "185.189.255.71",
      port: 7797,
      queryPort: 27026,
      status: "online",
      players: 24,
      maxPlayers: 60,
      currentMap: "Yehorivka",
      isVip: false,
    },
  ],
};

async function seedGames() {
  await db
    .insert(schema.games)
    .values(gamesSeed)
    .onConflictDoNothing({ target: schema.games.slug });

  return db
    .select()
    .from(schema.games)
    .where(inArray(schema.games.slug, gamesSeed.map((g) => g.slug)));
}

async function seedServers(gamesList: (typeof schema.games.$inferSelect)[]) {
  for (const game of gamesList) {
    const existing = await db
      .select({ id: schema.servers.id })
      .from(schema.servers)
      .where(eq(schema.servers.gameId, game.id))
      .limit(1);

    if (existing.length > 0) continue;

    const templates = serverTemplates[game.slug] ?? [];
    if (templates.length === 0) continue;

    await db.insert(schema.servers).values(
      templates.map((t) => ({
        gameId: game.id,
        ...t,
      }))
    );
  }
}

async function seedWipes() {
  const existing = await db
    .select({ id: schema.wipes.id })
    .from(schema.wipes)
    .limit(1);

  if (existing.length > 0) return;

  const serverRows = await db
    .select({ id: schema.servers.id })
    .from(schema.servers)
    .limit(8);

  if (serverRows.length === 0) return;

  const now = Date.now();
  const values = serverRows.map((s, idx) => ({
    serverId: s.id,
    type: (idx % 2 === 0 ? "full" : "map") as WipeType,
    scheduledAt: new Date(now + (idx + 2) * 24 * 60 * 60 * 1000),
    description:
      idx % 2 === 0
        ? "Полный вайп: карта, прогресс, базы,的物品"
        : "Вайп карты: прогресс и предметы сохраняются",
  }));

  await db.insert(schema.wipes).values(values);
}

async function main() {
  console.log("🌱 Seeding GAMEPORT database...");

  const gamesList = await seedGames();
  await seedServers(gamesList);
  await seedWipes();

  const [gamesCount, serversCount, wipesCount] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(schema.games),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.servers),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.wipes),
  ]);

  console.log(
    `✅ Seed completed: games=${gamesCount[0]?.count ?? 0}, servers=${
      serversCount[0]?.count ?? 0
    }, wipes=${wipesCount[0]?.count ?? 0}`
  );
}

main().catch((e) => {
  console.error("❌ Seed failed:", e);
  process.exit(1);
});
