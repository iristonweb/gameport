import { createHash } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const hasUpstash = !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
const redis = hasUpstash ? Redis.fromEnv() : null;
const limiters = new Map<string, Ratelimit>();
const mem = new Map<string, { count: number; resetAt: number }>();
let warned = false;

export async function rateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  if (redis) {
    const ck = limit + ":" + windowMs;
    let rl = limiters.get(ck);
    if (!rl) { rl = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(limit, Math.ceil(windowMs / 1000) + " s" as `${number} s`), prefix: "gp:rl" }); limiters.set(ck, rl); }
    const { success } = await rl.limit(key);
    return success;
  }
  if (!warned) { console.warn("[rate-limit] Upstash not configured; using in-memory fallback (DB unique indexes remain the real anti-spam guard)"); warned = true; }
  const now = Date.now();
  const b = mem.get(key);
  if (!b || b.resetAt <= now) { mem.set(key, { count: 1, resetAt: now + windowMs }); return true; }
  if (b.count >= limit) return false;
  b.count++;
  return true;
}

export function sha256(text: string): string {
  const salt = process.env.AUTH_SECRET ?? "dev-salt";
  return createHash("sha256").update(salt + ":" + text).digest("hex");
}