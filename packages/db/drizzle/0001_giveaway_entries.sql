CREATE TABLE IF NOT EXISTS "giveaway_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "giveaway_id" uuid NOT NULL,
  "user_id" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "giveaway_entries_unique" ON "giveaway_entries" ("giveaway_id","user_id");