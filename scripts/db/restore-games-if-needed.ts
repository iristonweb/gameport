import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });

import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import type { ClientConfig } from "pg";

interface GameRow {
  id?: string;
  slug: string;
  name: string;
  description?: string | null;
  cover_image?: string | null;
  genre: string;
  steam_app_id?: number | null;
  tags?: unknown;
  is_featured?: boolean | null;
  created_at?: string | Date | null;
  updated_at?: string | Date | null;
}

const url = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "")
  .replace(/[?&]sslmode=[^&]*/g, "")
  .replace(/\?$/, "");

if (!url) {
  console.error("no DATABASE_URL");
  process.exitCode = 1;
} else {
  const backupPath = path.join(process.cwd(), "logs", "games-backup.json");
  if (!fs.existsSync(backupPath)) {
    console.log("no backup file, skip restore");
  } else {
    const c = new Client({
      connectionString: url,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 15000,
    } as ClientConfig);

    async function main(): Promise<void> {
      const backup = JSON.parse(fs.readFileSync(backupPath, "utf8")) as GameRow[];
      await c.connect();

      const before = await c.query("SELECT count(*)::int AS n FROM games");
      const current = Number(before.rows[0]?.n ?? 0);
      console.log("current_games=" + String(current) + " backup_games=" + String(backup.length));

      if (current >= backup.length) {
        console.log("restore_not_needed");
        await c.end();
        return;
      }

      for (const g of backup) {
        await c.query(
          `INSERT INTO games (
            id, slug, name, description, cover_image, genre, steam_app_id, tags, is_featured, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6::game_genre, $7, $8::jsonb, $9, $10, $11
          )
          ON CONFLICT (slug) DO UPDATE SET
            name = EXCLUDED.name,
            description = EXCLUDED.description,
            cover_image = EXCLUDED.cover_image,
            genre = EXCLUDED.genre,
            steam_app_id = EXCLUDED.steam_app_id,
            tags = EXCLUDED.tags,
            is_featured = EXCLUDED.is_featured,
            updated_at = EXCLUDED.updated_at`,
          [
            g.id ?? null,
            g.slug,
            g.name,
            g.description ?? null,
            g.cover_image ?? null,
            g.genre,
            g.steam_app_id ?? null,
            JSON.stringify(g.tags ?? []),
            g.is_featured ?? false,
            g.created_at ?? new Date().toISOString(),
            g.updated_at ?? new Date().toISOString(),
          ]
        );
      }

      const after = await c.query("SELECT count(*)::int AS n FROM games");
      console.log("restored_games=" + String(after.rows[0]?.n));
      await c.end();
    }

    main().catch((e: unknown) => {
      console.error(e instanceof Error ? e.message : String(e));
      process.exitCode = 1;
    });
  }
}