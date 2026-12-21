import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i6c-floor-close");
fs.mkdirSync(BK, { recursive: true });
const nobom = s => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
const P = p => path.join(R, p);
const rd = p => fs.readFileSync(P(p), "utf8");
const wr = (p, s) => fs.writeFileSync(P(p), s, "utf8");
function bk(p) {
  if (!fs.existsSync(P(p))) return;
  const d = path.join(BK, p.replace(/[\\/:*?"<>|[\]]/g, "_"));
  fs.mkdirSync(path.dirname(d), { recursive: true });
  fs.copyFileSync(P(p), d);
}
const CF = "app/api/cron/refresh-cache/route.ts";
if (!fs.existsSync(P(CF))) {
  console.log("MISSING " + CF);
  process.exit(2);
}
bk(CF);
let c = nobom(rd(CF));
let changes = 0;
const NEW_COMMENT = "// Deterministic bot-farm flags live in src/lib/rating.ts (SUSPECT_SQL): slot overflow >150% + engine ceilings.";
const commentRe = /\/\/[^\n]*>=\s*150[^\n]*/g;
const commentHits = (c.match(commentRe) || []).length;
if (commentHits) {
  c = c.replace(commentRe, NEW_COMMENT);
  changes += commentHits;
  console.log("REPLACED stale comments: " + commentHits);
}
const blockRe = /await\s+db\.execute\(\s*sql`\s*UPDATE\s+servers\s+s\s+SET\s+players_suspect[\s\S]*?`\s*\)\s*;/g;
const blockHits = (c.match(blockRe) || []).length;
if (blockHits) {
  c = c.replace(blockRe, "await db.execute(sql.raw(SUSPECT_SQL));");
  changes += blockHits;
  console.log("REPLACED suspect blocks: " + blockHits);
}
if (changes > 0) {
  wr(CF, c);
  console.log("WROTE " + CF + " changes=" + changes);
} else {
  console.log("NO CHANGES");
}
const c2 = nobom(rd(CF));
const lines2 = c2.split(/\r?\n/);
const isComment = l => {
  const t = l.trim();
  return t.startsWith("//") || t.startsWith("*") || t.startsWith("/*");
};
console.log("--- CONTEXT 28..40 ---");
for (let i = 27; i < Math.min(lines2.length, 40); i++) {
  console.log((i + 1) + ": " + lines2[i].trim().slice(0, 200));
}
const suspectBlockRe = /UPDATE\s+servers\s+s\s+SET\s+players_suspect[\s\S]*?`/g;
let badBlock = false;
let m;
while ((m = suspectBlockRe.exec(c2)) !== null) {
  if (m[0].includes(">= 150") || m[0].includes(">=150")) badBlock = true;
}
let nearCode = false;
lines2.forEach((l, i) => {
  if (/players_suspect/.test(l) && !isComment(l)) {
    const win = lines2
      .slice(Math.max(0, i - 12), Math.min(lines2.length, i + 13))
      .filter(x => !isComment(x));
    if (win.some(x => />=\s*150/.test(x))) nearCode = true;
  }
});
const codeFloor = lines2.filter(l => !isComment(l)).some(l => />=\s*150/.test(l));
const commentFloor = lines2.filter(isComment).some(l => />=\s*150/.test(l));
const checks = [
  ["imports SUSPECT_SQL", c2.includes("SUSPECT_SQL")],
  ["calls sql.raw(SUSPECT_SQL)", c2.includes("sql.raw(SUSPECT_SQL)")],
  ["calls sql.raw(RATING_SQL)", c2.includes("sql.raw(RATING_SQL)")],
  ["no legacy floor inside suspect assignment", !badBlock],
  ["no code >=150 near players_suspect", !nearCode],
  ["no current_players >=150 in code", !codeFloor],
  ["no stale >=150 in comments", !commentFloor],
  ["no inline CASE g.slug", !/CASE\s+g\.slug/.test(c2)],
];
console.log("\n--- FINAL CHECKS ---");
for (const [label, ok] of checks) {
  console.log((ok ? "  OK   " : "  FAIL ") + label);
}
const failed = checks.filter(x => !x[1]);
if (failed.length) {
  console.log("\nUNRESOLVED: send output above");
  process.exit(2);
}
console.log("\nCLOSED");