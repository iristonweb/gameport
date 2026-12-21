import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i6-antifraud");
fs.mkdirSync(BK, { recursive: true });
const nobom = s => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
const P = p => path.join(R, p);
const rd = p => fs.readFileSync(P(p), "utf8");
const wr = (p, s) => { fs.mkdirSync(path.dirname(P(p)), { recursive: true }); fs.writeFileSync(P(p), s, "utf8"); };
function bk(p){ if(!fs.existsSync(P(p)))return; const d=path.join(BK,p.replace(/[\\/:*?"<>|[\]]/g,"_")); fs.mkdirSync(path.dirname(d),{recursive:true}); fs.copyFileSync(P(p),d); }
const out=[], warn=[];
function patch(file, pairs){
  if(!fs.existsSync(P(file))){ warn.push("missing "+file); return; }
  bk(file);
  let s = nobom(rd(file)), n = 0;
  for (const [a,b] of pairs){
    const hits = s.split(a).length - 1;
    if (hits !== 1){ warn.push(file+" :: expected 1 hit, got "+hits+" :: "+String(a).slice(0,70)); continue; }
    s = s.split(a).join(b); n++;
  }
  wr(file,s); out.push(file+"  ("+n+")");
}
const SUSPECT_SQL = [
  "UPDATE servers s SET players_suspect = (",
  "(COALESCE(s.max_players,0) > 0 AND COALESCE(s.current_players,0)::numeric > s.max_players::numeric * 1.5)",
  "OR COALESCE(s.current_players,0) > CASE g.slug",
  "WHEN 'cs16' THEN 32 WHEN 'css' THEN 64 WHEN 'cs2' THEN 64",
  "WHEN 'tf2' THEN 33 WHEN 'l4d2' THEN 32 WHEN 'gmod' THEN 128",
  "WHEN 'rust' THEN 2000 WHEN 'dayz' THEN 127 WHEN 'arma3' THEN 200",
  "WHEN 'hll' THEN 100 WHEN 'squad' THEN 100 WHEN 'postscriptum' THEN 100",
  "WHEN 'mordhau' THEN 80 WHEN 'chivalry2' THEN 64 WHEN 'insurgency' THEN 64",
  "WHEN 'nmrih' THEN 16 WHEN 'svencoop' THEN 32 WHEN 'kf2' THEN 32",
  "WHEN 'ns2' THEN 32 WHEN 'rs2' THEN 64 WHEN 'ro2' THEN 64",
  "WHEN 'blackmesa' THEN 32 WHEN 'drg' THEN 8 WHEN 'ror2' THEN 16",
  "ELSE 256 END",
  ") FROM games g WHERE g.id = s.game_id AND s.status = 'online'"
].join(" ");
const rf = "src/lib/rating.ts";
bk(rf);
let r = nobom(rd(rf));
if (r.includes("SUSPECT_SQL")) { warn.push("rating.ts already has SUSPECT_SQL"); }
else {
  r = r.replace(/\s*$/, "\n") + '\n/** Deterministic bot-farm detection. Shared by cron/refresh-cache and scripts/db/reflag-suspect.ts. */\nexport const SUSPECT_SQL = "' + SUSPECT_SQL + '";\n';
  wr(rf, r); out.push(rf + "  (+SUSPECT_SQL)");
}
const CAPPED = "'current_players', CASE WHEN COALESCE(s.max_players,0) > 0 THEN LEAST(COALESCE(s.current_players,0), s.max_players) ELSE COALESCE(s.current_players,0) END,";
patch("app/api/cron/refresh-cache/route.ts", [
  ['import { RATING_SQL } from "@/lib/rating";', 'import { RATING_SQL, SUSPECT_SQL } from "@/lib/rating";'],
  ["'current_players', s.current_players,", CAPPED],
]);
const cf = "app/api/cron/refresh-cache/route.ts";
bk(cf);
let c = nobom(rd(cf));
const re = /await db\.execute\(sql`UPDATE servers s SET players_suspect[\s\S]*?`\);/;
if (re.test(c)) { c = c.replace(re, "await db.execute(sql.raw(SUSPECT_SQL));"); wr(cf, c); out.push(cf + "  (suspect rules -> shared SQL)"); }
else { warn.push(cf + " :: suspect UPDATE block not matched"); }
patch("app/rating/page.tsx", [
  ["        s.activity_score,", "        s.activity_score,\n        s.players_suspect,"],
  ["        CASE WHEN s.status = 'online' THEN 0 ELSE 1 END,", "        CASE WHEN COALESCE(s.players_suspect,false) THEN 1 ELSE 0 END,\n        CASE WHEN s.status = 'online' THEN 0 ELSE 1 END,"],
  ["const players = num(s.current_players);", "const players = num(s.max_players) > 0 ? Math.min(num(s.current_players), num(s.max_players)) : num(s.current_players);"],
]);
const SCRIPT = [
  'import { config } from "dotenv";',
  'config({ path: ".env.local" });',
  'config({ path: ".env" });',
  'import { sql } from "drizzle-orm";',
  'import { db } from "../../packages/db/src/client";',
  'import { RATING_SQL, SUSPECT_SQL } from "../../src/lib/rating";',
  '',
  'function rows(res: unknown): Record<string, unknown>[] {',
  '  if (Array.isArray(res)) return res as Record<string, unknown>[];',
  '  return (res as { rows?: Record<string, unknown>[] })?.rows ?? [];',
  '}',
  '',
  'async function stats() {',
  '  const r = await db.execute(sql`',
  '    SELECT COUNT(*)::int AS servers,',
  '      COUNT(*) FILTER (WHERE players_suspect)::int AS suspect,',
  '      COUNT(*) FILTER (WHERE COALESCE(max_players,0) > 0 AND current_players > max_players)::int AS overflow,',
  '      COALESCE(MAX(activity_score),0)::int AS max_rating,',
  '      COALESCE(ROUND(AVG(activity_score)),0)::int AS avg_rating',
  '    FROM servers`);',
  '  return rows(r)[0] ?? {};',
  '}',
  '',
  'async function main() {',
  '  console.log("BEFORE " + JSON.stringify(await stats()));',
  '  await db.execute(sql.raw(SUSPECT_SQL));',
  '  await db.execute(sql`UPDATE servers SET players_suspect = false WHERE status <> $$online$$`);',
  '  await db.execute(sql.raw(RATING_SQL));',
  '  console.log("AFTER  " + JSON.stringify(await stats()));',
  '  const v = await db.execute(sql`SELECT COUNT(*)::int AS votes7d FROM server_votes WHERE voted_at > now() - interval $$7 days$$`);',
  '  console.log("VOTES  " + JSON.stringify(rows(v)[0] ?? {}));',
  '  const top = await db.execute(sql`',
  '    SELECT s.name, g.name AS game, s.activity_score::int AS rating,',
  '      s.current_players AS players, s.max_players AS slots, s.players_suspect AS suspect',
  '    FROM servers s LEFT JOIN games g ON g.id = s.game_id',
  '    WHERE NOT COALESCE(s.players_suspect,false)',
  '    ORDER BY s.activity_score DESC NULLS LAST, s.current_players DESC LIMIT 12`);',
  '  console.log("TOP12_CLEAN");',
  '  for (const x of rows(top)) console.log("  " + x.rating + " | " + x.game + " | " + x.name + " | " + x.players + "/" + x.slots);',
  '  process.exit(0);',
  '}',
  '',
  'main().catch((e) => { console.error(e); process.exit(1); });',
  ''
].join("\n");
wr("scripts/db/reflag-suspect.ts", SCRIPT);
out.push("created scripts/db/reflag-suspect.ts");
console.log("\n=== APPLIED ===");
out.forEach(x=>console.log("  OK  "+x));
if(warn.length){ console.log("\n=== WARNINGS ==="); warn.forEach(x=>console.log("  !!  "+x)); }
console.log("");