import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const P = p => path.join(R, p);
const exists = p => fs.existsSync(P(p));
const rd = p => fs.readFileSync(P(p), "utf8");
const wr = (p, s) => fs.writeFileSync(P(p), s, "utf8");
const nobom = s => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
const escapeRegExp = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const SKIP = new Set([
  "node_modules", ".next", ".git", ".archive", ".gameport-backups",
  "logs", "coverage", "dist", "build", "playwright-report", "test-results",
]);
function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!SKIP.has(e.name)) walk(full, files);
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs|css)$/.test(e.name)) {
      files.push(path.relative(R, full).replace(/\\/g, "/"));
    }
  }
  return files;
}
const targets = [];
for (const d of ["app", "src", "packages", "workers"]) walk(P(d), targets);
if (exists("tailwind.config.ts")) targets.push("tailwind.config.ts");
const HEX = [
  ["#0D1110", "#0A0A0B"],
  ["#F59E0B", "#FFB020"],
  ["#10B981", "#FF6A00"],
  ["#34D399", "#FF8A3D"],
  ["#059669", "#FF8A3D"],
  ["#d8ff5e", "#FF8A3D"],
  ["#C9F24D", "#FF6A00"],
  ["#0E2A1F", "#0A0A0B"],
  ["#F2F1EA", "#F5F6F7"],
  ["#16241C", "#1A1208"],
  ["#B45309", "#FFB020"],
  ["#38BDF8", "#FFB020"],
  ["#4CC3FF", "#C7CDD6"],
  ["#2A312B", "#C7CDD6"],
];
const WHITE_STRING = [
  ["border-[white]/15", "border-white/15"],
  ["border-[white]/10", "border-white/10"],
  ["border-[white]/8", "border-white/5"],
  ["bg-[white]/60", "bg-[#121214]/60"],
  ["bg-[white]/50", "bg-[#121214]/60"],
  ["bg-[white]/20", "bg-white/10"],
  ["bg-[white]/10", "bg-white/10"],
  ["bg-[white]/8", "bg-white/5"],
  ["bg-[white]/5", "bg-white/5"],
  ["hover:bg-[white]", "hover:bg-white/5"],
  ["bg-[white]", "bg-[#17171A]"],
  ["text-[white]", "text-white"],
];
function clean(s) {
  let o = s;
  for (const [oldColor, newColor] of HEX) {
    o = o.replace(new RegExp(escapeRegExp(oldColor), "gi"), newColor);
  }
  for (const [oldClass, newClass] of WHITE_STRING) {
    o = o.split(oldClass).join(newClass);
  }
  o = o.replace(/([a-zA-Z0-9_-]+:)bg-white(?![\/\w])/g, "$1bg-white/5");
  o = o.replace(/(?<![:\w\/-])bg-white(?![\/\w])/g, "bg-[#121214]");
  return o;
}
const changed = [];
for (const f of targets) {
  const before = nobom(rd(f));
  const after = clean(before);
  if (after !== before) {
    wr(f, after);
    changed.push(f);
  }
}
console.log("runtime_files_scanned=" + targets.length);
console.log("runtime_files_changed=" + changed.length);
for (const f of changed.slice(0, 20)) {
  console.log("  " + f);
}
if (changed.length > 20) {
  console.log("  ..." + (changed.length - 20));
}