import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
type Db = NodePgDatabase<typeof schema>;
let _db: Db | null = null;
let _pool: Pool | null = null;
let _initError: string | null = null;
function getDb(): Db {
  if (_db) return _db;
  const url = process.env.DATABASE_URL ?? process.env.DIRECT_URL;
  if (!url) {
    _initError = "DATABASE_URL is not set";
    throw new Error(_initError);
  }
  try {
    if (!_pool) {
      _pool = new Pool({
        connectionString: url,
        max: 3,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 10_000,
        allowExitOnIdle: true,
        ssl: { rejectUnauthorized: false },
      });
    }
    _db = drizzle(_pool, { schema });
    return _db;
  } catch (e) {
    _initError = e instanceof Error ? e.message : "DB init failed";
    throw e;
  }
}
export const db = new Proxy({} as Db, {
  get(_target, prop) {
    const instance = getDb();
    const value = (instance as unknown as Record<string | symbol, unknown>)[prop];
    if (typeof value === "function") {
      return (value as (...args: unknown[]) => unknown).bind(instance);
    }
    return value;
  },
});
export function isDbAvailable(): boolean {
  try {
    getDb();
    return true;
  } catch {
    return false;
  }
}
export function getDbInitError(): string | null {
  return _initError;
}