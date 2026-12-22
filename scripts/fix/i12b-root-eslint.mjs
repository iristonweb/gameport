import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const nobom = s => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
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
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(e.name)) {
      files.push(path.relative(R, full).replace(/\\/g, "/"));
    }
  }
  return files;
}
const dirs = ["app", "src", "packages", "workers", "tests"];
const live = [];
for (const d of dirs) walk(path.join(R, d), live);
if (fs.existsSync(path.join(R, "proxy.ts"))) live.push("proxy.ts");
const importRe = /(?:from|require\s*\()\s*["']([^"']+)["']/g;
const bad = [];
for (const rel of live) {
  const s = nobom(fs.readFileSync(path.join(R, rel), "utf8"));
  importRe.lastIndex = 0;
  let m;
  while ((m = importRe.exec(s)) !== null) {
    const spec = m[1];
    if (!spec.startsWith(".")) continue;
    const resolved = path
      .normalize(path.join(path.dirname(rel), spec))
      .replace(/\\/g, "/");
    if (
      resolved === "lib" ||
      resolved === "components" ||
      resolved.startsWith("lib/") ||
      resolved.startsWith("components/")
    ) {
      bad.push(rel + " -> " + spec);
    }
  }
}
if (bad.length) {
  console.log("root_live_imports=" + bad.length);
  bad.slice(0, 30).forEach(x => console.log("  " + x));
  process.exit(2);
}
const giPath = path.join(R, ".gitignore");
let gi = fs.existsSync(giPath) ? nobom(fs.readFileSync(giPath, "utf8")) : "";
const need = ["lib/", "components/", ".eslintcache"];
let giChanged = false;
for (const n of need) {
  const lines = gi.split(/\r?\n/).map(x => x.trim());
  if (!lines.includes(n)) {
    gi = gi.trimEnd() + "\n" + n + "\n";
    giChanged = true;
  }
}
if (giChanged) fs.writeFileSync(giPath, gi, "utf8");
const pkgPath = path.join(R, "package.json");
const pkg = JSON.parse(nobom(fs.readFileSync(pkgPath, "utf8")));
let lintChanged = false;
if (pkg.scripts && pkg.scripts.lint !== "eslint .") {
  pkg.scripts.lint = "eslint .";
  lintChanged = true;
}
if (lintChanged) {
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");
}
console.log("root_live_imports=0");
console.log("gitignore_updated=" + giChanged);
console.log("lint_script_updated=" + lintChanged);