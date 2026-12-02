import { Client } from "pg";
import * as dotenv from "dotenv";
import * as fs from "fs";
import * as path from "path";

dotenv.config({ path: ".env.local" });

function cleanStatement(raw: string): string {
  return raw
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n")
    .trim();
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }

  const client = new Client({ connectionString });
  await client.connect();

  const migrationsDir = path.resolve(process.cwd(), "packages/db/migrations");

  if (!fs.existsSync(migrationsDir)) {
    console.error("❌ migrations directory not found");
    await client.end();
    process.exit(1);
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  if (files.length === 0) {
    console.error("❌ No SQL migration files found");
    await client.end();
    process.exit(1);
  }

  for (const file of files) {
    const sqlText = fs.readFileSync(path.join(migrationsDir, file), "utf-8");
    const statements = sqlText
      .split(";")
      .map(cleanStatement)
      .filter(Boolean);

    console.log(`🚀 Processing ${file} (${statements.length} statements)`);

    for (const statement of statements) {
      try {
        await client.query(statement);
      } catch (e: any) {
        const msg = e?.message || String(e);
        if (
          msg.includes("already exists") ||
          msg.includes("42P07") ||
          msg.includes("42710")
        ) {
          continue;
        }

        console.error("❌ Failed statement:");
        console.error(statement.slice(0, 240));
        console.error(msg);
        await client.end();
        process.exit(1);
      }
    }

    console.log(`✅ ${file} processed`);
  }

  await client.end();
  console.log("✅ Migration bootstrap finished");
}

main().catch((e) => {
  console.error("❌ Migration fatal:", e);
  process.exit(1);
});
