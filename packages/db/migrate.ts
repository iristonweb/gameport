import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL/DIRECT_URL not set");
// Parse URL and add ssl config
const poolConfig: any = {
  connectionString: url,
  max: 1,
  connectionTimeoutMillis: 15000,
  query_timeout: 60000,
};
// Add SSL if not disabled
if (!url.includes('sslmode=disable')) {
  poolConfig.ssl = { rejectUnauthorized: false };
}
const pool = new Pool(poolConfig);
const db = drizzle(pool);
console.log('Running migrations...');
await migrate(db, { migrationsFolder: "./packages/db/migrations" });
await pool.end();
console.log('Migrations applied successfully');
