import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull(),
  email: text("email").unique(),
  steamId: text("steam_id").unique(),
  vkId: text("vk_id").unique(),
  discordId: text("discord_id").unique(),
  avatar: text("avatar"),
  balance: doublePrecision("balance").notNull().default(0),
  role: text("role").notNull().default("USER"), // USER, OWNER, ADMIN
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const gamesTable = pgTable("games", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  genre: text("genre").notNull(),
  description: text("description").notNull(),
  coverImage: text("cover_image").notNull(),
  sysReqMin: text("sys_req_min").notNull(),
  sysReqRec: text("sys_req_rec").notNull(),
});
export const projectsTable = pgTable("projects", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  banner: text("banner"),
  customDomain: text("custom_domain"),
  plan: text("plan").notNull().default("FREE"), // FREE, PRO
  planExpireAt: timestamp("plan_expire_at", { withTimezone: true }),
  shopApiKey: text("shop_api_key").notNull().unique(),
  shopBalance: doublePrecision("shop_balance").notNull().default(0),
  ownerId: integer("owner_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const serversTable = pgTable("servers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  gameSlug: text("game_slug")
    .notNull()
    .references(() => gamesTable.slug),
  projectId: integer("project_id")
    .notNull()
    .references(() => projectsTable.id, { onDelete: "cascade" }),
  ip: text("ip").notNull(),
  port: integer("port").notNull(),
  queryPort: integer("query_port").notNull(),
  rconPort: integer("rcon_port"),
  rconPassword: text("rcon_password"),
  apiKey: text("api_key").notNull().unique(),
  online: integer("online").notNull().default(0),
  maxPlayers: integer("max_players").notNull().default(100),
  map: text("map").notNull().default("Chernarusplus"),
  mode: text("mode").notNull().default("PvP"),
  mods: text("mods").notNull().default(""),
  uptimePercent: doublePrecision("uptime_percent").notNull().default(100),
  trustScore: integer("trust_score").notNull().default(100),
  isVip: boolean("is_vip").notNull().default(false),
  vipColor: text("vip_color"),
  nextWipeAt: timestamp("next_wipe_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const votesTable = pgTable("votes", {
  id: serial("id").primaryKey(),
  serverId: integer("server_id")
    .notNull()
    .references(() => serversTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => usersTable.id),
  steamId: text("steam_id"),
  vkId: text("vk_id"),
  ipAddress: text("ip_address"),
  claimed: boolean("claimed").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const shopOffersTable = pgTable("shop_offers", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projectsTable.id, { onDelete: "cascade" }),
  serverId: integer("server_id").references(() => serversTable.id),
  title: text("title").notNull(),
  description: text("description"),
  image: text("image"),
  price: doublePrecision("price").notNull(),
  type: text("type").notNull().default("ITEM"), // ITEM, VIP, CURRENCY
  rconCommand: text("rcon_command"),
  stockCount: integer("stock_count"),
  isActive: boolean("is_active").notNull().default(true),
});
export const shopOperationsTable = pgTable("shop_operations", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projectsTable.id),
  serverId: integer("server_id")
    .notNull()
    .references(() => serversTable.id),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id),
  offerId: integer("offer_id").references(() => shopOffersTable.id),
  amount: doublePrecision("amount").notNull(),
  currency: text("currency").notNull().default("CREDIT"), // CREDIT, BONUS
  delivery: text("delivery").notNull().default("API"), // API, ADMIN, ONLINE
  type: text("type").notNull().default("SHOP"), // SHOP, DONATE
  status: text("status").notNull().default("PENDING"), // PENDING, DELIVERY, SUCCESS, CANCELED, ERROR
  claimed: boolean("claimed").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const userBonusesTable = pgTable(
  "user_bonuses",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    serverId: integer("server_id")
      .notNull()
      .references(() => serversTable.id, { onDelete: "cascade" }),
    amount: doublePrecision("amount").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [uniqueIndex("user_server_bonus_idx").on(table.userId, table.serverId)],
);
export const shopRestrictionsTable = pgTable(
  "shop_restrictions",
  {
    id: serial("id").primaryKey(),
    serverId: integer("server_id")
      .notNull()
      .references(() => serversTable.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    listType: text("list_type").notNull(), // BLACKLIST, WHITELIST
  },
  (table) => [uniqueIndex("server_user_restriction_idx").on(table.serverId, table.userId)],
);
export const shopDiscountsTable = pgTable(
  "shop_discounts",
  {
    id: serial("id").primaryKey(),
    serverId: integer("server_id")
      .notNull()
      .references(() => serversTable.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    percent: doublePrecision("percent").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [uniqueIndex("server_user_discount_idx").on(table.serverId, table.userId)],
);
export const promocodesTable = pgTable("promocodes", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  description: text("description").notNull(),
  discountPct: integer("discount_pct"),
  bonusAmount: doublePrecision("bonus_amount"),
  projectId: integer("project_id").references(() => projectsTable.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
});
export const giveawaysTable = pgTable("giveaways", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  prize: text("prize").notNull(),
  image: text("image"),
  participantsCount: integer("participants_count").notNull().default(0),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  isFinished: boolean("is_finished").notNull().default(false),
});
export const articlesTable = pgTable("articles", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  category: text("category").notNull(), // NEWS, GUIDE, PATCHNOTE
  excerpt: text("excerpt").notNull(),
  content: text("content").notNull(),
  gameSlug: text("game_slug").references(() => gamesTable.slug),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const ticketsTable = pgTable("tickets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id),
  category: text("category").notNull(), // PAYMENT, ABUSE, API, OTHER
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("OPEN"), // OPEN, ANSWERED, CLOSED
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
