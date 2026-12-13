import { drizzle } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';
import * as schema from './schema';
let _db: ReturnType<typeof drizzle> | null = null;
let _initError: string | null = null;
function getDb() {
  if (_db) return _db;
  const url = process.env.DATABASE_URL;
  if (!url) {
    _initError = 'DATABASE_URL is not set';
    throw new Error(_initError);
  }
  try {
    const sql = neon(url);
    _db = drizzle(sql, { schema });
    return _db;
  } catch (e) {
    _initError = e instanceof Error ? e.message : 'DB init failed';
    throw e;
  }
}
export const db = new Proxy({} as ReturnType<typeof drizzle>, {
  get(_target, prop) {
    const instance = getDb();
    const value = (instance as any)[prop];
    if (typeof value === 'function') {
      return value.bind(instance);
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