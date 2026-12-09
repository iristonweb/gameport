import { defineConfig } from 'drizzle-kit';
import { config } from 'dotenv';
config({ path: '.env.local' });
config({ path: '.env' });
export default defineConfig({
  schema: './packages/db/src/schema/index.ts',
  out: './packages/db/migrations',
  dialect: 'postgresql',
  dbCredentials: { url: (process.env.DIRECT_URL ?? process.env.DATABASE_URL)! },
  strict: true,
  verbose: true,
});