import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i6b-suspect-durable");
fs.mkdirSync(BK, { recursive: true });
const nobom = s => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
const P = p => path.join(R, p);
const rd = p => fs.readFileSync(P(p), "utf8");
const wr = (p, s) => { fs.mkdirSync(path.dirname(P(p)), { recursive: true }); fs.writeFileSync(P(p), s, "utf8"); };
function bk(p){ if(!fs.existsSync(P(p)))return; const d=path.join(BK,p.replace(/[\\/:*?"<>|[\]]/g,"_")); fs.mkdirSync(path.dirname(d),{recursive:true}); fs.copyFileSync(P(p),d); }
const out=[], warn=[];
const CF = "app/api/cron/refresh-cache/route.ts";
bk(CF);
let c = nobom(rd(CF));
const RE = /await\s+db\.execute\(\s*sql`\s*UPDATE\s+servers\s+s\s+SET\s+players_suspect[\s\S]*?`\s*\)\s*;/;
if (RE.test(c)) {
  c = c.replace(RE, "await db.execute(sql.raw(SUSPECT_SQL));");
  wr(CF, c);
  out.push(CF + "  (inline suspect SQL -> shared SUSPECT_SQL)");
} else if (c.includes("sql.raw(SUSPECT_SQL)")) {
  out.push(CF + "  (already wired, noop)");
} else {
  warn.push(CF + " :: STILL NOT MATCHED");
  const lines = c.split(/\r?\n/);
  const i = lines.findIndex(l => l.includes("players_suspect"));
  console.log("\n--- EVIDENCE: " + CF + " around first players_suspect ---");
  for (let k = Math.max(0, i - 6); k < Math.min(lines.length, i + 30); k++) console.log((k+1) + ": " + lines[k]);
}
c = nobom(rd(CF));
const checks = [
  ["imports SUSPECT_SQL", c.includes("SUSPECT_SQL")],
  ["calls sql.raw(SUSPECT_SQL)", c.includes("sql.raw(SUSPECT_SQL)")],
  ["calls sql.raw(RATING_SQL)", c.includes("sql.raw(RATING_SQL)")],
  ["no legacy >= 150 floor", !/>=\s*150/.test(c)],
  ["no inline CASE g.slug", !/CASE\s+g\.slug/.test(c)],
];
console.log("\n--- CRON WIRING ---");
for (const [label, ok] of checks) { console.log((ok ? "  OK   " : "  FAIL ") + label); if (!ok) warn.push(CF + " :: " + label); }
const RF = "src/lib/rating.ts";
bk(RF);
let r = nobom(rd(RF));
if (r.includes("isSuspectOnline")) {
  out.push(RF + "  (mirror already present, noop)");
} else {
  const MIRROR = [
    "",
    "/** TS mirror of SUSPECT_SQL. Keep in sync with the SQL above. */",
    "export const SUSPECT_OVERFLOW_RATIO = 1.5;",
    "export const SUSPECT_DEFAULT_CEILING = 256;",
    "export const SUSPECT_CEILINGS: Record<string, number> = {",
    "  cs16: 32, css: 64, cs2: 64,",
    "  tf2: 33, l4d2: 32, gmod: 128,",
    "  rust: 2000, dayz: 127, arma3: 200,",
    "  hll: 100, squad: 100, postscriptum: 100,",
    "  mordhau: 80, chivalry2: 64, insurgency: 64,",
    "  nmrih: 16, svencoop: 32, kf2: 32,",
    "  ns2: 32, rs2: 64, ro2: 64,",
    "  blackmesa: 32, drg: 8, ror2: 16,",
    "};",
    "",
    "export function isSuspectOnline(input: {",
    "  slug?: string | null;",
    "  players?: number | null;",
    "  maxPlayers?: number | null;",
    "}): boolean {",
    "  const players = Math.max(0, Math.floor(Number(input.players ?? 0)) || 0);",
    "  const max = Math.max(0, Math.floor(Number(input.maxPlayers ?? 0)) || 0);",
    "  if (max > 0 && players > max * SUSPECT_OVERFLOW_RATIO) return true;",
    "  const ceiling = SUSPECT_CEILINGS[String(input.slug ?? \"\")] ?? SUSPECT_DEFAULT_CEILING;",
    "  return players > ceiling;",
    "}",
    ""
  ].join("\n");
  wr(RF, r.replace(/\s*$/, "\n") + MIRROR);
  out.push(RF + "  (+isSuspectOnline mirror)");
}
const TEST = [
  'import { describe, it, expect } from "vitest";',
  'import { isSuspectOnline } from "../../src/lib/rating";',
  '',
  'describe("bot-farm detection", () => {',
  '  it("flags impossible slot overflow", () => {',
  '    expect(isSuspectOnline({ slug: "cs16", players: 79, maxPlayers: 32 })).toBe(true);',
  '    expect(isSuspectOnline({ slug: "rust", players: 800, maxPlayers: 500 })).toBe(true);',
  '  });',
  '',
  '  it("flags engine-ceiling violations even without overflow", () => {',
  '    expect(isSuspectOnline({ slug: "cs16", players: 46, maxPlayers: 32 })).toBe(true);',
  '    expect(isSuspectOnline({ slug: "cs16", players: 45, maxPlayers: 32 })).toBe(true);',
  '    expect(isSuspectOnline({ slug: "tf2", players: 40, maxPlayers: 40 })).toBe(true);',
  '  });',
  '',
  '  it("keeps legit reserved-slot servers clean", () => {',
  '    expect(isSuspectOnline({ slug: "tf2", players: 27, maxPlayers: 24 })).toBe(false);',
  '    expect(isSuspectOnline({ slug: "tf2", players: 25, maxPlayers: 24 })).toBe(false);',
  '    expect(isSuspectOnline({ slug: "tf2", players: 32, maxPlayers: 32 })).toBe(false);',
  '    expect(isSuspectOnline({ slug: "l4d2", players: 22, maxPlayers: 21 })).toBe(false);',
  '    expect(isSuspectOnline({ slug: "nmrih", players: 9, maxPlayers: 9 })).toBe(false);',
  '    expect(isSuspectOnline({ slug: "rust", players: 600, maxPlayers: 500 })).toBe(false);',
  '  });',
  '',
  '  it("falls back to a generic ceiling for unknown games", () => {',
  '    expect(isSuspectOnline({ slug: "unknown", players: 300, maxPlayers: 0 })).toBe(true);',
  '    expect(isSuspectOnline({ slug: "unknown", players: 200, maxPlayers: 0 })).toBe(false);',
  '    expect(isSuspectOnline({ slug: null, players: 0, maxPlayers: 0 })).toBe(false);',
  '  });',
  '});',
  ''
].join("\n");
wr("tests/unit/rating-suspect.test.ts", TEST);
out.push("created tests/unit/rating-suspect.test.ts");
console.log("\n=== APPLIED ===");
out.forEach(x=>console.log("  OK  "+x));
if(warn.length){ console.log("\n=== WARNINGS ==="); warn.forEach(x=>console.log("  !!  "+x)); }
console.log("");