import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const SKIP = new Set(["node_modules",".next",".git",".archive",".gameport-backups","logs","coverage","dist","build"]);
function walk(d, files = []) {
  if (!fs.existsSync(d)) return files;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const f = path.join(d, e.name);
    if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(f, files); }
    else if (/\.(ts|tsx|js|jsx|mjs|cjs|css)$/.test(e.name)) files.push(path.relative(R, f).replace(/\\/g, "/"));
  }
  return files;
}
const files = walk(R);
const BAD_HEX = /#0D1110|#F59E0B|#10B981|#34D399|#059669|#d8ff5e|#C9F24D|#0E2A1F|#F2F1EA|#16241C|#B45309|#38BDF8|#4CC3FF|#2A312B/gi;
const WHITE = /bg-\[white\]|border-\[white\]|text-\[white\]|(?<![\w\/-])bg-white(?![\/\w])/g;
const MOJI = /[\u00D0\u00D1\u00C2\u00C3][\u0080-\uFFFF]/g;
let hT = 0, wT = 0, mT = 0, filesWith = 0;
const bad = [];
for (const f of files) {
  const s = fs.readFileSync(path.join(R, f), "utf8");
  const h = (s.match(BAD_HEX) || []).length;
  const w = (s.match(WHITE) || []).length;
  const m = (s.match(MOJI) || []).length;
  hT += h; wT += w; mT += m;
  if (h || w || m) { filesWith++; bad.push({ f, h, w, m }); }
}
const rootLegacy = files.filter(f => /^(lib|components)\//.test(f));
console.log("=== STATE ON " + process.env.GIT_BRANCH + " ===");
console.log("scanned_files=" + files.length);
console.log("legacy_hex=" + hT + "  white_classes=" + wT + "  high_risk_moji=" + mT);
console.log("files_with_residual=" + filesWith);
console.log("root_legacy_tracked=" + rootLegacy.length);
if (rootLegacy.length) { console.log("\n--- ROOT LEGACY FILES (first 40) ---"); rootLegacy.slice(0, 40).forEach(f => console.log("  " + f)); }
if (bad.length) { console.log("\n--- TOP RESIDUAL FILES ---"); bad.sort((a,b)=>(b.h+b.w+b.m)-(a.h+a.w+a.m)).slice(0, 25).forEach(r => console.log("  " + r.f + " hex=" + r.h + " white=" + r.w + " moji=" + r.m)); }