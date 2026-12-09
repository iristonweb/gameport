import { pgTable, text, integer, timestamp, boolean, jsonb, uuid, index, uniqueIndex } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { users, servers } from "./index";
export const serverApiKeys = pgTable("server_api_keys", {
  id: uuid("id").primaryKey().defaultRandom(),
  serverId: uuid("server_id").references(() => servers.id, { onDelete: "cascade" }).notNull(),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  keyHash: text("key_hash").notNull().unique(),
  prefix: text("prefix").notNull(),
  label: text("label").notNull().default("default"),
  scopes: jsonb("scopes").$type<string[]>().default(["payments:read", "products:write"]),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  revokedAt: timestamp("revoked_at"),
}, (t) => ({
  serverIdx: index("srv_api_keys_srv_idx").on(t.serverId),
  userIdx: index("srv_api_keys_user_idx").on(t.userId),
}));
export const paymentProvidersEnum = ["robokassa", "enot", "lava", "manual"] as const;
export type PaymentProvider = typeof paymentProvidersEnum[number];
export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  externalId: text("external_id").notNull().unique(),
  provider: text("provider").notNull(),
  serverId: uuid("server_id").references(() => servers.id).notNull(),
  userId: text("user_id").references(() => users.id),
  amount: integer("amount").notNull(),
  currency: text("currency").notNull().default("RUB"),
  status: text("status").notNull().default("pending"),
  payerDetails: jsonb("payer_details"),
  rawPayload: jsonb("raw_payload"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  paidAt: timestamp("paid_at"),
  fulfilledAt: timestamp("fulfilled_at"),
}, (t) => ({
  serverIdx: index("payments_srv_idx").on(t.serverId),
  userIdx: index("payments_user_idx").on(t.userId),
  statusIdx: index("payments_status_idx").on(t.status),
}));
export const paymentItems = pgTable("payment_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  paymentId: uuid("payment_id").references(() => payments.id, { onDelete: "cascade" }).notNull(),
  productId: uuid("product_id").notNull(),
  quantity: integer("quantity").notNull().default(1),
  price: integer("price").notNull(),
  rconCommand: text("rcon_command"),
  deliveredAt: timestamp("delivered_at"),
  deliveryAttempts: integer("delivery_attempts").default(0),
  deliveryError: text("delivery_error"),
}, (t) => ({
  paymentIdx: index("pay_items_pay_idx").on(t.paymentId),
}));
export const serverClaims = pgTable("server_claims", {
  id: uuid("id").primaryKey().defaultRandom(),
  serverId: uuid("server_id").references(() => servers.id, { onDelete: "cascade" }).notNull(),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  challengeToken: text("challenge_token").notNull().unique(),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  verifiedAt: timestamp("verified_at"),
}, (t) => ({
  userSrvIdx: uniqueIndex("claims_user_srv_idx").on(t.userId, t.serverId),
}));
export const autodonateRelations1 = relations(serverApiKeys, ({ one }) => ({
  server: one(servers, { fields: [serverApiKeys.serverId], references: [servers.id] }),
  user: one(users, { fields: [serverApiKeys.userId], references: [users.id] }),
}));
export const autodonateRelations2 = relations(payments, ({ one, many }) => ({
  server: one(servers, { fields: [payments.serverId], references: [servers.id] }),
  items: many(paymentItems),
}));
export const autodonateRelations3 = relations(paymentItems, ({ one }) => ({
  payment: one(payments, { fields: [paymentItems.paymentId], references: [payments.id] }),
}));