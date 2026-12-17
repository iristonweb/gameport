import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });

import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import type { ClientConfig } from "pg";

const url = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "")
  .replace(/[?&]sslmode=[^&]*/g, "")
  .replace(/\?$/, "");

if (!url) {
  console.error("no DATABASE_URL");
  process.exitCode = 1;
} else {
  const c = new Client({
    connectionString: url,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  } as ClientConfig);

  async function main(): Promise<void> {
    await c.connect();
    const r = await c.query("SELECT row_to_json(g)::text AS j FROM games g ORDER BY slug");
    const rows = r.rows as { j: string }[];
    const out = path.join(process.cwd(), "logs", "games-backup.json");
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, "[" + rows.map((x) => x.j).join(",") + "]\n", "utf8");
    console.log("backed_up_games=" + String(rows.length));
    await c.end();
  }

  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exitCode = 1;
  });
}