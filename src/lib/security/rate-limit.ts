import { createHash } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
const hasUpstash = !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
const redis = hasUpstash ? Redis.fromEnv() : null;
const limiters = new Map<string, Ratelimit>();
// Dev-only fallback (single process). In production Upstash is required.
const mem = new Map<string, { count: number; resetAt: number }>();
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  if (redis) {
    const ck = `${limit}:${windowMs}`;
    let rl = limiters.get(ck);
    if (!rl) {
      rl = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(limit, `${Math.ceil(windowMs / 1000)} s` as `${number} s`), prefix: "gp:rl" });
      limiters.set(ck, rl);
    }
    const { success } = await rl.limit(key);
    return success;
  }
  if (process.env.NODE_ENV === "production") {
    console.warn("[rate-limit] Upstash not configured in production - failing closed");
    return false;
  }
  const now = Date.now();
  const b = mem.get(key);
  if (!b || b.resetAt <= now) { mem.set(key, { count: 1, resetAt: now + windowMs }); return true; }
  if (b.count >= limit) return false;
  b.count++;
  return true;
}
/** Real SHA-256, salted with AUTH_SECRET for stable private IP hashing. */
export function sha256(text: string): string {
  const salt = process.env.AUTH_SECRET ?? "dev-salt";
  return createHash("sha256").update(`${salt}:${text}`).digest("hex");
}