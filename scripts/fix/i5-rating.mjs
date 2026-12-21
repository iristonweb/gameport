import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i5-rating");
fs.mkdirSync(BK, { recursive: true });
const nobom = s => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
const P = p => path.join(R, p);
const rd = p => fs.readFileSync(P(p), "utf8");
const wr = (p, s) => { fs.mkdirSync(path.dirname(P(p)), { recursive: true }); fs.writeFileSync(P(p), s, "utf8"); };
function bk(p){ if(!fs.existsSync(P(p)))return; const d=path.join(BK,p.replace(/[\\/:*?"<>|[\]]/g,"_")); fs.mkdirSync(path.dirname(d),{recursive:true}); fs.copyFileSync(P(p),d); }
const out=[], warn=[];
function patch(file, pairs, regexes){
  if(!fs.existsSync(P(file))){ warn.push("missing "+file); return; }
  bk(file);
  let s = nobom(rd(file)), n = 0;
  for (const [a,b] of (pairs||[])){
    if(!s.includes(a)){ warn.push(file+" :: not found :: "+String(a).slice(0,70)); continue; }
    n += s.split(a).length - 1; s = s.split(a).join(b);
  }
  for (const [re,b] of (regexes||[])){
    const hits = (s.match(re)||[]).length;
    if(!hits){ warn.push(file+" :: regex miss :: "+String(re).slice(0,70)); continue; }
    s = s.replace(re,b); n += hits;
  }
  wr(file,s); out.push(file+"  ("+n+")");
}
const RATING = `/**
 * GAMEPORT canonical rating. Single source of truth.
 * Mirrored in SQL inside /api/cron/refresh-cache and scripts/recompute-ratings.ts.
 * Public contract: /rating page. Do not change weights without updating that page.
 */
export const RATING_WEIGHTS = {
  fill: 45,
  votes7d: 30,
  uptime7d: 25,
  vipBonus: 8,
  boostBonus: 15,
  bonusCap: 20,
  votesCap: 100,
} as const;
export type RatingInput = {
  players: number | null | undefined;
  maxPlayers: number | null | undefined;
  votes7d: number | null | undefined;
  /** 0..100 share of online probes over 7 days. null = no probe history. */
  uptime7d: number | null | undefined;
  isVip: boolean | null | undefined;
  boostActive: boolean | null | undefined;
  suspect: boolean | null | undefined;
};
function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
export function computeRating(i: RatingInput): number {
  if (i.suspect) return 0;
  const max = Math.max(1, num(i.maxPlayers));
  const players = Math.max(0, Math.min(max, num(i.players)));
  const fill = players / max;
  const votes = Math.max(0, Math.min(RATING_WEIGHTS.votesCap, num(i.votes7d)));
  const voteScore = (votes / RATING_WEIGHTS.votesCap) * RATING_WEIGHTS.votes7d;
  const up = i.uptime7d == null ? null : Math.max(0, Math.min(100, num(i.uptime7d)));
  const uptimeScore = up == null ? 0 : (up / 100) * RATING_WEIGHTS.uptime7d;
  const bonus = Math.min(
    RATING_WEIGHTS.bonusCap,
    (i.isVip ? RATING_WEIGHTS.vipBonus : 0) + (i.boostActive ? RATING_WEIGHTS.boostBonus : 0)
  );
  const total = fill * RATING_WEIGHTS.fill + voteScore + uptimeScore + bonus;
  return Math.max(0, Math.min(100, Math.round(total)));
}
/** SQL expression list used by both the cron and the backfill script. */
export const RATING_SQL = "WITH snap AS (SELECT server_id, COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status = 'online')::int AS up FROM server_status_snapshots WHERE timestamp > now() - interval '7 days' GROUP BY server_id), v7 AS (SELECT server_id, COUNT(*)::int AS n FROM server_votes WHERE voted_at > now() - interval '7 days' GROUP BY server_id), bst AS (SELECT DISTINCT server_id FROM server_boosts WHERE status = 'active' AND ends_at > now()), scored AS (SELECT s.id, CASE WHEN COALESCE(s.players_suspect,false) THEN 0 ELSE LEAST(100, GREATEST(0, ROUND(45.0 * LEAST(1.0, COALESCE(s.current_players,0)::numeric / GREATEST(1, COALESCE(s.max_players,0))::numeric) + 30.0 * LEAST(COALESCE(v7.n,0), 100)::numeric / 100.0 + 25.0 * CASE WHEN COALESCE(snap.total,0) = 0 THEN 0 ELSE snap.up::numeric / snap.total END + LEAST(20, (CASE WHEN COALESCE(s.is_vip,false) THEN 8 ELSE 0 END) + (CASE WHEN bst.server_id IS NOT NULL THEN 15 ELSE 0 END))))) END AS score FROM servers s LEFT JOIN snap ON snap.server_id = s.id LEFT JOIN v7 ON v7.server_id = s.id LEFT JOIN bst ON bst.server_id = s.id) UPDATE servers s SET activity_score = scored.score FROM scored WHERE s.id = scored.id AND COALESCE(s.activity_score,-1)::int <> scored.score";
`;
wr("src/lib/rating.ts", RATING);
out.push("created src/lib/rating.ts: canonical weights + TS mirror + shared SQL");
const TEST = `import { describe, it, expect } from "vitest";
import { computeRating, RATING_WEIGHTS } from "../src/lib/rating";
describe("canonical rating", () => {
  it("suspect servers always score zero", () => {
    expect(computeRating({ players: 100, maxPlayers: 100, votes7d: 100, uptime7d: 100, isVip: true, boostActive: true, suspect: true })).toBe(0);
  });
  it("full server with perfect uptime and votes reaches 100", () => {
    expect(computeRating({ players: 64, maxPlayers: 64, votes7d: 100, uptime7d: 100, isVip: false, boostActive: false, suspect: false })).toBe(100);
  });
  it("missing uptime history contributes zero, not a fabricated value", () => {
    const withHistory = computeRating({ players: 32, maxPlayers: 64, votes7d: 0, uptime7d: 100, suspect: false });
    const noHistory = computeRating({ players: 32, maxPlayers: 64, votes7d: 0, uptime7d: null, suspect: false });
    expect(withHistory).toBe(48);
    expect(noHistory).toBe(23);
  });
  it("bonus is capped at 20 even with vip plus boost", () => {
    const base = { players: 0, maxPlayers: 64, votes7d: 0, uptime7d: 0, suspect: false };
    expect(computeRating({ ...base, isVip: true, boostActive: true })).toBe(RATING_WEIGHTS.bonusCap);
  });
  it("impossible player counts are clamped to slots", () => {
    expect(computeRating({ players: 500, maxPlayers: 64, votes7d: 0, uptime7d: 0, suspect: false })).toBe(45);
  });
  it("zero slots never divides by zero", () => {
    expect(computeRating({ players: 10, maxPlayers: 0, votes7d: 0, uptime7d: 0, suspect: false })).toBe(45);
  });
});
`;
wr("tests/unit/rating.test.ts", TEST);
out.push("created tests/unit/rating.test.ts");
patch("packages/worker/src/index.ts", [
  ["      activityScore: players, updatedAt: new Date(),", "      updatedAt: new Date(),"],
]);
patch("app/api/cron/refresh-cache/route.ts", [
  ['import { TIERS } from "@/lib/premium";', 'import { TIERS } from "@/lib/premium";\nimport { RATING_SQL } from "@/lib/rating";'],
], [
  [/await db\.execute\(sql`UPDATE servers SET activity_score = 0 WHERE players_suspect AND COALESCE\(activity_score,0\) <> 0`\);/,
   'await db.execute(sql.raw(RATING_SQL));'],
]);
patch("src/lib/catalog.ts", [], [
  [/const fillRatio = sql<number>`[\s\S]*?`;\r?\n/, ""],
  [/const freshnessFactor = sql<number>`[\s\S]*?`;\r?\n/, ""],
  [/const honestScore = sql<number>`[\s\S]*?`;/,
   'const honestScore = sql<number>`COALESCE(${servers.activityScore}, 0)::int`;'],
]);
const RECOMPUTE = `import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import { sql } from "drizzle-orm";
import { db } from "../packages/db/src/client";
import { RATING_SQL } from "../src/lib/rating";
function rows(res: unknown): Record<string, unknown>[] {
  if (Array.isArray(res)) return res as Record<string, unknown>[];
  const r = res as { rows?: Record<string, unknown>[] };
  return r?.rows ?? [];
}
async function stats() {
  const res = await db.execute(sql\`
    SELECT COUNT(*)::int AS n,
           COALESCE(ROUND(AVG(activity_score)),0)::int AS avg,
           COALESCE(MAX(activity_score),0)::int AS max,
           COUNT(*) FILTER (WHERE activity_score > 100)::int AS over100,
           COUNT(*) FILTER (WHERE activity_score > 0)::int AS nonzero
    FROM servers
  \`);
  return rows(res)[0] ?? {};
}
async function main() {
  console.log("BEFORE " + JSON.stringify(await stats()));
  await db.execute(sql.raw(RATING_SQL));
  console.log("AFTER  " + JSON.stringify(await stats()));
  const top = await db.execute(sql\`
    SELECT s.name, g.name AS game, s.activity_score::int AS rating,
           s.current_players AS players, s.max_players AS slots, s.is_vip, s.players_suspect
    FROM servers s LEFT JOIN games g ON g.id = s.game_id
    ORDER BY s.activity_score DESC NULLS LAST, s.current_players DESC
    LIMIT 15
  \`);
  console.log("TOP15");
  for (const r of rows(top)) {
    console.log("  " + r.rating + " | " + r.game + " | " + r.name + " | " + r.players + "/" + r.slots + " | vip=" + r.is_vip + " | suspect=" + r.players_suspect);
  }
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
`;
bk("scripts/recompute-ratings.ts"); wr("scripts/recompute-ratings.ts", RECOMPUTE);
out.push("scripts/recompute-ratings.ts: uses canonical SQL, reports over100 anomalies");
patch("app/rating/page.tsx", [], [
  [/(value="45%"\s+text=")[^"]*(")/,
   '$1\u0417\u0430\u043F\u043E\u043B\u043D\u0435\u043D\u043D\u043E\u0441\u0442\u044C: \u0438\u0433\u0440\u043E\u043A\u0438 / \u0441\u043B\u043E\u0442\u044B.$2'],
]);
console.log("\n=== APPLIED ===");
out.forEach(x=>console.log("  OK  "+x));
if(warn.length){ console.log("\n=== WARNINGS ==="); warn.forEach(x=>console.log("  !!  "+x)); }
console.log("");