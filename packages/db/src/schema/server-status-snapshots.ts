import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const serverStatusSnapshotsTable = pgTable(
  "server_status_snapshots",
  {
    id: serial("id").primaryKey(),
    serverSlug: text("server_slug").notNull(),
    state: text("state").$type<"online" | "no_data">().notNull(),
    available: boolean("available"),
    onlinePlayers: integer("online_players"),
    maxPlayers: integer("max_players"),
    latencyMs: integer("latency_ms"),
    sampledAt: timestamp("sampled_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("server_status_snapshots_slug_sampled_at_idx").on(
      table.serverSlug,
      table.sampledAt,
    ),
  ],
);

export const insertServerStatusSnapshotSchema = createInsertSchema(
  serverStatusSnapshotsTable,
).omit({ id: true });

export type InsertServerStatusSnapshot = z.infer<
  typeof insertServerStatusSnapshotSchema
>;
export type ServerStatusSnapshot =
  typeof serverStatusSnapshotsTable.$inferSelect;
