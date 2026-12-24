import fs from "node:fs";
import { Redis } from "@upstash/redis";
const t = fs.readFileSync(".env.local", "utf8");
const get = (k) => (t.match(new RegExp("^\\s*" + k + "\\s*=\\s*(.+)$", "m")) || [])[1]?.trim().replace(/^["']|["']$/g, "");
const url = get("UPSTASH_REDIS_REST_URL"), token = get("UPSTASH_REDIS_REST_TOKEN");
if (!url || !token) { console.log("UPSTASH_LOCAL_MISSING"); process.exit(0); }
try {
  const r = new Redis({ url, token });
  const pong = await Promise.race([r.ping(), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 5000))]);
  console.log("UPSTASH_PING=" + pong);
} catch (e) { console.log("UPSTASH_PING_FAIL=" + (e.message || e)); }
