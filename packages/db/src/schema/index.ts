import {
  pgTable, text, timestamp, integer, boolean, jsonb, uuid, date,
  index, uniqueIndex, pgEnum, real, numeric} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { z } from 'zod';
export const gameGenreEnum = pgEnum('game_genre', ['survival','fps','mmo','sandbox','strategy','rpg']);
export const serverStatusEnum = pgEnum('server_status', ['online','offline','maintenance']);
export const orderStatusEnum = pgEnum('order_status', ['pending','paid','fulfilled','cancelled','refunded']);
export const games = pgTable('games', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  coverImage: text('cover_image'),
  genre: gameGenreEnum('genre').notNull(),
  steamAppId: integer('steam_app_id'),
  tags: jsonb('tags').$type<string[]>().default([]),
  isFeatured: boolean('is_featured').default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({ slugIdx: uniqueIndex('games_slug_idx').on(t.slug) }));
export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  logo: text('logo'),
  banner: text('banner'),
  website: text('website'),
  discord: text('discord'),
  vk: text('vk'),
  ownerId: text('owner_id'),
  isVerified: boolean('is_verified').default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({ slugIdx: uniqueIndex('projects_slug_idx').on(t.slug) }));
export const servers = pgTable('servers', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').references(() => projects.id),
  gameId: uuid('game_id').references(() => games.id).notNull(),
  name: text('name').notNull(),
  address: text('address').notNull(),
  port: integer('port').notNull(),
  queryPort: integer('query_port'),
  rconPort: integer('rcon_port'),
  rconPassword: text('rcon_password'),
  status: serverStatusEnum('status').default('offline'),
  currentPlayers: integer('current_players').default(0),
  maxPlayers: integer('max_players').default(0),
  map: text('map'),
  gameMode: text('game_mode'),
  version: text('version'),
  tags: jsonb('tags').$type<string[]>().default([]),
  isVip: boolean('is_vip').default(false),
  wipeDate: timestamp('wipe_date'),
  nextWipeDate: timestamp('next_wipe_date'),
  description: text('description'),
  logo: text('logo'),
  banner: text('banner'),
  votes: integer('votes').default(0),
  pingMs: integer('ping_ms'),
  activityScore: real('activity_score').default(0),
  playersSuspect: boolean('players_suspect').default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  addrIdx: uniqueIndex('servers_addr_idx').on(t.address, t.port),
  gameIdx: index('servers_game_idx').on(t.gameId),
  statusIdx: index('servers_status_idx').on(t.status),
  vipIdx: index('servers_vip_idx').on(t.isVip),
}));
export const serverStatusSnapshots = pgTable('server_status_snapshots', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: uuid('server_id').references(() => servers.id, { onDelete: 'cascade' }).notNull(),
  players: integer('players').notNull(),
  status: serverStatusEnum('status').notNull(),
  pingMs: integer('ping_ms'),
  timestamp: timestamp('timestamp').defaultNow().notNull(),
}, (t) => ({
  idx: index('snapshots_srv_ts_idx').on(t.serverId, t.timestamp),
}));
export const serverVotes = pgTable('server_votes', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: uuid('server_id').references(() => servers.id, { onDelete: 'cascade' }).notNull(),
  userId: text('user_id'),
  ipHash: text('ip_hash').notNull(),
  votedAt: timestamp('voted_at').defaultNow().notNull(),
  votedDay: date('voted_day').notNull(),
}, (t) => ({
  userIdx: uniqueIndex('votes_user_srv_day_idx').on(t.userId, t.serverId, t.votedDay),
  ipIdx: uniqueIndex('votes_ip_srv_day_idx').on(t.ipHash, t.serverId, t.votedDay),
  lookupIdx: index('votes_srv_ip_time_idx').on(t.serverId, t.ipHash, t.votedAt),
}));
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  name: text('name'),
  email: text('email').unique(),
  emailVerified: timestamp('email_verified'),
  image: text('image'),
  steamId: text('steam_id').unique(),
  vkId: text('vk_id').unique(),
  discordId: text('discord_id').unique(),
  balance: integer('balance').default(0),
  isPro: boolean('is_pro').default(false),
  premiumTier: text('premium_tier').default('free').notNull(),
  premiumExpiresAt: timestamp('premium_expires_at'),
  bonusVotes: integer('bonus_votes').default(0).notNull(),
  boosters: integer('boosters').default(0).notNull(),
  autoVote: boolean('auto_vote').default(false).notNull(),
  role: text('role').default('user').notNull(),
        credits: integer('credits').default(0).notNull(),
        votesToday: integer('votes_today').default(0).notNull(),
        lastVoteAt: timestamp('last_vote_at'),
        voteStreak: integer('vote_streak').default(0).notNull(),
        bonusMultiplier: numeric('bonus_multiplier', { precision: 4, scale: 2 }).default('1.00').notNull(),
        discordLinked: boolean('discord_linked').default(false).notNull(),
        telegramLinked: boolean('telegram_linked').default(false).notNull(),
        telegramId: text('telegram_id'),
        passwordChangedAt: timestamp('password_changed_at'),
        discordUsername: text('discord_username'),
        discordVerifiedAt: timestamp('discord_verified_at'),
        telegramUsername: text('telegram_username'),
        telegramVerifiedAt: timestamp('telegram_verified_at'),
        customImage: text('custom_image'),
  proExpiresAt: timestamp('pro_expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});export const serverBoosts = pgTable('server_boosts', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: uuid('server_id').references(() => servers.id, { onDelete: 'cascade' }).notNull(),
  userId: text('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  startsAt: timestamp('starts_at').defaultNow().notNull(),
  endsAt: timestamp('ends_at').notNull(),
  status: text('status').default('active').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({
  serverIdx: index('server_boosts_server_idx').on(t.serverId),
  userIdx: index('server_boosts_user_idx').on(t.userId),
  statusEndsIdx: index('server_boosts_status_ends_idx').on(t.status, t.endsAt),
}));
export const accounts = pgTable('accounts', {
  userId: text('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  type: text('type').notNull(),
  provider: text('provider').notNull(),
  providerAccountId: text('provider_account_id').notNull(),
  refresh_token: text('refresh_token'),
  access_token: text('access_token'),
  expires_at: integer('expires_at'),
}, (t) => ({ pk: index('accounts_pk').on(t.provider, t.providerAccountId) }));
export const sessions = pgTable('sessions', {
  sessionToken: text('session_token').primaryKey(),
  userId: text('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  expires: timestamp('expires', { mode: 'date' }).notNull(),
});
export const products = pgTable('products', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: uuid('server_id').references(() => servers.id),
  name: text('name').notNull(),
  description: text('description'),
  price: integer('price').notNull(),
  currency: text('currency').default('RUB'),
  category: text('category'),
  image: text('image'),
  isAvailable: boolean('is_available').default(true),
  rconCommand: text('rcon_command'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({ srvIdx: index('products_srv_idx').on(t.serverId) }));
export const orders = pgTable('orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').references(() => users.id).notNull(),
  productId: uuid('product_id').references(() => products.id).notNull(),
  serverId: uuid('server_id').references(() => servers.id),
  status: orderStatusEnum('status').default('pending'),
  amount: integer('amount').notNull(),
  paymentMethod: text('payment_method'),
  paymentId: text('payment_id'),
  rconExecuted: boolean('rcon_executed').default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({ userIdx: index('orders_user_idx').on(t.userId) }));
export const wipes = pgTable('wipes', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: uuid('server_id').references(() => servers.id).notNull(),
  wipeDate: timestamp('wipe_date').notNull(),
  type: text('type').default('full'),
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
export const reviews = pgTable("reviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  serverId: uuid("server_id").references(() => servers.id, { onDelete: "cascade" }).notNull(),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => ({
  srvUserIdx: uniqueIndex("reviews_srv_user_idx").on(t.serverId, t.userId),
}));
export const referrals = pgTable("referrals", {
  id: uuid("id").primaryKey().defaultRandom(),
  referrerId: text("referrer_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  referredId: text("referred_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  code: text("code").notNull().unique(),
  reward: integer("reward").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => ({
  codeIdx: uniqueIndex("referrals_code_idx").on(t.code),
}));
export const giveaways = pgTable('giveaways', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  description: text('description'),
  prize: text('prize').notNull(),
  imageUrl: text('image_url'),
  startDate: timestamp('start_date').notNull(),
  endDate: timestamp('end_date').notNull(),
  winnerId: text('winner_id').references(() => users.id),
  status: text('status').default('active'),
  participants: integer('participants').default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
export const giveawayEntries = pgTable('giveaway_entries', {
  id: uuid('id').primaryKey().defaultRandom(),
  giveawayId: uuid('giveaway_id').references(() => giveaways.id, { onDelete: 'cascade' }).notNull(),
  userId: text('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({
  uniq: uniqueIndex('giveaway_entries_gw_user_idx').on(t.giveawayId, t.userId),
}));
export const promoCodes = pgTable('promo_codes', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: text('code').notNull().unique(),
  discount: integer('discount').notNull(),
  type: text('type').default('percentage'),
  maxUses: integer('max_uses'),
  currentUses: integer('current_uses').default(0),
  expiresAt: timestamp('expires_at'),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
export { serverApiKeys, payments, paymentItems, serverClaims } from './autodonate';
export const blogPosts = pgTable('blog_posts', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  excerpt: text('excerpt'),
  content: text('content').notNull(),
  coverImage: text('cover_image'),
  authorId: text('author_id').references(() => users.id),
  category: text('category'),
  tags: jsonb('tags').$type<string[]>().default([]),
  published: boolean('published').default(false),
  publishedAt: timestamp('published_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
export const tickets = pgTable('tickets', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').references(() => users.id).notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  status: text('status').default('open'),
  priority: text('priority').default('normal'),
  response: text('response'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
export const apiKeys = pgTable('api_keys', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').references(() => users.id).notNull(),
  key: text('key').notNull().unique(),
  name: text('name').notNull(),
  permissions: jsonb('permissions').$type<string[]>().default([]),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id'),
  action: text('action').notNull(),
  entity: text('entity').notNull(),
  entityId: text('entity_id'),
  details: jsonb('details'),
  ipAddress: text('ip_address'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
// Relations
export const gamesRelations = relations(games, ({ many }) => ({ servers: many(servers) }));
export const projectsRelations = relations(projects, ({ many }) => ({ servers: many(servers) }));
export const serversRelations = relations(servers, ({ one, many }) => ({
  game: one(games, { fields: [servers.gameId], references: [games.id] }),
  project: one(projects, { fields: [servers.projectId], references: [projects.id] }),
  snapshots: many(serverStatusSnapshots),
  votes: many(serverVotes),
  products: many(products),
}));
export const usersRelations = relations(users, ({ many }) => ({
  accounts: many(accounts),
  sessions: many(sessions),
  orders: many(orders),
  tickets: many(tickets),
  apiKeys: many(apiKeys),
}));
// Zod validation
export const createServerSchema = z.object({
  name: z.string().min(3).max(100),
  address: z.string().regex(/^(\d{1,3}\.){3}\d{1,3}$/, "Invalid IP"),
  port: z.number().int().min(1).max(65535),
  gameId: z.string().uuid(),
});
export const voteSchema = z.object({ serverId: z.string().uuid() });
export const adminAudit = pgTable('admin_audit', {
  id: uuid('id').primaryKey().defaultRandom(),
  adminId: text('admin_id').notNull(),
  action: text('action').notNull(),
  target: text('target'),
  detail: jsonb('detail'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({
  adminIdx: index('admin_audit_admin_idx').on(t.adminId),
  createdIdx: index('admin_audit_created_idx').on(t.createdAt),
}));export const serverModeration = pgTable('server_moderation', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: uuid('server_id').references(() => servers.id, { onDelete: 'cascade' }).notNull().unique(),
  submitterId: text('submitter_id').references(() => users.id).notNull(),
  status: text('status').default('pending').notNull(),
  note: text('note'),
  decidedBy: text('decided_by'),
  decidedAt: timestamp('decided_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({
  statusIdx: index('server_mod_status_idx').on(t.status),
  submitterIdx: index('server_mod_submitter_idx').on(t.submitterId),
}));export const localAccounts = pgTable('local_accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull().unique(),
  email: text('email').notNull().unique(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  emailVerifiedAt: timestamp('email_verified_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({
  emailIdx: index('local_accounts_email_idx').on(t.email),
  usernameIdx: index('local_accounts_username_idx').on(t.username),
}));
export const socialBonusGrants = pgTable(
  "social_bonus_grants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    rewardType: text("reward_type").notNull().default("bonus_votes"),
    amount: integer("amount").notNull().default(1),
    periodStart: timestamp("period_start").notNull(),
    periodEnd: timestamp("period_end").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("social_bonus_grants_idempotency_key_idx").on(t.idempotencyKey)]
);// ─── VOTE ECONOMY TABLES ───────────────────────────────────────────
export const voteHistory = pgTable('vote_history', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    serverId: uuid('server_id').notNull().references(() => servers.id, { onDelete: 'cascade' }),
    creditsEarned: integer('credits_earned').notNull(),
    multiplierApplied: numeric('multiplier_applied', { precision: 4, scale: 2 }).notNull(),
    source: text('source').default('manual').notNull(), // manual | autovote | premium
    votedAt: timestamp('voted_at').defaultNow().notNull(),
}, (t) => [
    index('vote_history_user_idx').on(t.userId),
    index('vote_history_server_idx').on(t.serverId),
    index('vote_history_time_idx').on(t.votedAt),
    uniqueIndex('vote_history_unique_vote').on(t.userId, t.serverId, t.votedAt),
]);
export const transactions = pgTable('transactions', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(), // credit | debit | refund | admin_adjust
    amount: integer('amount').notNull(),
    balanceAfter: integer('balance_after').notNull(),
    reason: text('reason').notNull(),
    referenceId: uuid('reference_id'), // order_id or vote_id
    serverId: uuid('server_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
    index('transactions_user_idx').on(t.userId),
    index('transactions_type_idx').on(t.type),
    index('transactions_time_idx').on(t.createdAt),
]);
export const shopProducts = pgTable('shop_products', {
    id: uuid('id').defaultRandom().primaryKey(),
    serverId: uuid('server_id').notNull().references(() => servers.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description'),
    category: text('category').notNull().default('item'), // vip | resource | service | cosmetic | bundle
    priceCredits: integer('price_credits').notNull(),
    priceRub: integer('price_rub'), // optional fiat price
    rconCommand: text('rcon_command'), // template: give vip {steamId} 30
    rconDelayMs: integer('rcon_delay_ms').default(500).notNull(),
    stock: integer('stock'), // null = unlimited
    maxPerUser: integer('max_per_user'), // null = unlimited
    image: text('image'),
    isActive: boolean('is_active').default(true).notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => [
    index('shop_products_server_idx').on(t.serverId),
    index('shop_products_category_idx').on(t.category),
    index('shop_products_active_idx').on(t.isActive),
]);
export const shopOrders = pgTable('shop_orders', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    serverId: uuid('server_id').notNull().references(() => servers.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').notNull().references(() => shopProducts.id, { onDelete: 'restrict' }),
    quantity: integer('quantity').default(1).notNull(),
    totalCredits: integer('total_credits').notNull(),
    totalRub: integer('total_rub'),
    paymentMethod: text('payment_method').default('credits').notNull(), // credits | rub | mixed
    status: text('status').default('pending').notNull(), // pending | processing | delivered | failed | refunded
    rconOutput: text('rcon_output'),
    errorMessage: text('error_message'),
    deliveredAt: timestamp('delivered_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => [
    index('shop_orders_user_idx').on(t.userId),
    index('shop_orders_server_idx').on(t.serverId),
    index('shop_orders_status_idx').on(t.status),
    index('shop_orders_time_idx').on(t.createdAt),
]);
export const subscriptionHistory = pgTable('subscription_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().references(() => users.id),
  action: text('action').notNull(), // grant, extend, revoke
  tier: text('tier').notNull(), // free, premium, pro, max
  duration: text('duration'), // 1m, 3m, 6m, 1y, or null for revoke
  grantedBy: text('granted_by').references(() => users.id),
  reason: text('reason'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
// GAMEPORT achievements + streaks (additive)
export const achievements = pgTable("achievements", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(),
  rarity: text("rarity").notNull().default("common"),
  icon: text("icon"),
  criteria: text("criteria").notNull(),
  rewardXp: integer("reward_xp").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
export const userAchievements = pgTable("user_achievements", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  achievementId: uuid("achievement_id").notNull(),
  unlockedAt: timestamp("unlocked_at").defaultNow().notNull(),
}, (t) => [index("ua_user_idx").on(t.userId)]);
export const dailyChallenges = pgTable("daily_challenges", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  date: text("date").notNull(),
  type: text("type").notNull(),
  target: integer("target").notNull(),
  current: integer("current").notNull().default(0),
  completed: boolean("completed").notNull().default(false),
  rewardXp: integer("reward_xp").notNull().default(0),
  rewardCoins: integer("reward_coins").notNull().default(0),
  completedAt: timestamp("completed_at"),
}, (t) => [index("dc_user_date_idx").on(t.userId, t.date)]);
export const userStreaks = pgTable("user_streaks", {
  userId: uuid("user_id").primaryKey(),
  current: integer("current").notNull().default(0),
  longest: integer("longest").notNull().default(0),
  lastDate: text("last_date"),
  freezes: integer("freezes").notNull().default(0),
  coins: integer("coins").notNull().default(0),
  xp: integer("xp").notNull().default(0),
});
