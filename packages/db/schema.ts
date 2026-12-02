import { pgTable, text, integer, timestamp, boolean, jsonb, uuid, decimal, pgEnum } from "drizzle-orm/pg-core";
export const roleEnum = pgEnum("role", ["user", "moderator", "admin"]);
export const serverStatusEnum = pgEnum("server_status", ["online", "offline", "maintenance"]);
export const wipeTypeEnum = pgEnum("wipe_type", ["full", "map", "blueprint"]);
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  steamId: text("steam_id").unique(),
  discordId: text("discord_id").unique(),
  email: text("email").unique(),
  username: text("username").notNull(),
  avatarUrl: text("avatar_url"),
  balance: decimal("balance", { precision: 10, scale: 2 }).default("0.00"),
  role: roleEnum("role").default("user"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
export const games = pgTable("games", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").unique().notNull(),
  name: text("name").notNull(),
  shortName: text("short_name").notNull(),
  coverUrl: text("cover_url").notNull(),
  tags: jsonb("tags").$type<string[]>().default([]),
  isActive: boolean("is_active").default(true),
});
export const servers = pgTable("servers", {
  id: uuid("id").defaultRandom().primaryKey(),
  gameId: uuid("game_id").references(() => games.id).notNull(),
  name: text("name").notNull(),
  ip: text("ip").notNull(),
  port: integer("port").notNull(),
  queryPort: integer("query_port"),
  rconPassword: text("rcon_password"),
  status: serverStatusEnum("status").default("offline"),
  players: integer("players").default(0),
  maxPlayers: integer("max_players").default(0),
  currentMap: text("current_map"),
  lastSeen: timestamp("last_seen"),
  isVip: boolean("is_vip").default(false),
});
export const wipes = pgTable("wipes", {
  id: uuid("id").defaultRandom().primaryKey(),
  serverId: uuid("server_id").references(() => servers.id).notNull(),
  type: wipeTypeEnum("type").notNull(),
  scheduledAt: timestamp("scheduled_at").notNull(),
  description: text("description"),
});
