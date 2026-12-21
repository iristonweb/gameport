import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i5-type");
fs.mkdirSync(BK, { recursive: true });
const f = "src/lib/rating.ts";
const abs = path.join(R, f);
fs.copyFileSync(abs, path.join(BK, "src_lib_rating.ts.bak"));
let s = fs.readFileSync(abs, "utf8");
if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1);
const pairs = [
  ["  players: number | null | undefined;", "  players?: number | null;"],
  ["  maxPlayers: number | null | undefined;", "  maxPlayers?: number | null;"],
  ["  votes7d: number | null | undefined;", "  votes7d?: number | null;"],
  ["  /** 0..100 share of online probes over 7 days. null = no probe history. */", "  /** 0..100 share of online probes over 7 days. null/undefined = no probe history. */"],
  ["  uptime7d: number | null | undefined;", "  uptime7d?: number | null;"],
  ["  isVip: boolean | null | undefined;", "  isVip?: boolean | null;"],
  ["  boostActive: boolean | null | undefined;", "  boostActive?: boolean | null;"],
  ["  suspect: boolean | null | undefined;", "  suspect?: boolean | null;"],
];
let n = 0;
const warn = [];
for (const [a, b] of pairs) {
  const hits = s.split(a).length - 1;
  if (hits !== 1) { warn.push("expected 1 hit, got " + hits + " :: " + a.trim().slice(0, 60)); continue; }
  s = s.split(a).join(b);
  n++;
}
fs.writeFileSync(abs, s, "utf8");
console.log("PATCHED " + f + "  (" + n + "/" + pairs.length + ")");
if (warn.length) { console.log("WARNINGS:"); warn.forEach(x => console.log("  !! " + x)); }
const m = s.match(/export type RatingInput = \{[\s\S]*?\};/);
console.log("\n--- RatingInput now ---\n" + (m ? m[0] : "NOT FOUND"));