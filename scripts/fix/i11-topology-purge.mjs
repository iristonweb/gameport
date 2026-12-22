import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const P = p => path.join(R, p);
const exists = p => fs.existsSync(P(p));
const log = [];
function move(src, dst) {
  if (!exists(src)) { log.push("MISSING " + src); return; }
  fs.mkdirSync(path.dirname(P(dst)), { recursive: true });
  fs.copyFileSync(P(src), P(dst));
  fs.unlinkSync(P(src));
  log.push("MOVED " + src + " -> " + dst);
}
function replaceOnce(file, from, to) {
  if (!exists(file)) { log.push("MISSING " + file); return; }
  let s = fs.readFileSync(P(file), "utf8");
  if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1);
  if (!s.includes(from)) { log.push("ANCHOR_NOT_FOUND " + file + " :: " + from.slice(0, 60)); return; }
  s = s.split(from).join(to);
  fs.writeFileSync(P(file), s, "utf8");
  log.push("PATCHED " + file);
}
// 1) move the two still-imported root modules into src/
move("components/gameport/SanitizedHtml.tsx", "src/components/gameport/SanitizedHtml.tsx");
move("lib/db/dedupe.ts", "src/lib/db/dedupe.ts");
// 2) repoint the two live imports
replaceOnce("app/blog/[slug]/page.tsx",
  "from '../../../components/gameport/SanitizedHtml'",
  "from \"@/components/gameport/SanitizedHtml\"");
replaceOnce("tests/unit/db/dedupe.test.ts",
  "from '../../../lib/db/dedupe'",
  "from '../../../src/lib/db/dedupe'");
// 3) drop the dead duplicate favicon route under src/app
if (exists("src/app/favicon.ico/route.ts")) {
  fs.unlinkSync(P("src/app/favicon.ico/route.ts"));
  log.push("REMOVED src/app/favicon.ico/route.ts");
}
// 4) scan runtime code for any remaining imports resolving into root lib/ or components/
const importRe = /from\s+["']([^"']+)["']/g;
function resolvesToRoot(fromFile, spec) {
  if (!spec.startsWith(".")) return false;
  const resolved = path.normalize(path.join(path.dirname(fromFile), spec));
  const rel = path.relative(R, resolved).replace(/\\/g, "/");
  return rel.startsWith("lib/") || rel.startsWith("components/");
}
function walk(dir, files) {
  if (!fs.existsSync(dir)) return files;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, files);
    else if (/\.(ts|tsx)$/.test(e.name)) files.push(full);
  }
  return files;
}
const runtimeFiles = [];
for (const d of ["app", "src"]) walk(P(d), runtimeFiles);
if (exists("proxy.ts")) runtimeFiles.push(P("proxy.ts"));
const leftovers = [];
for (const f of runtimeFiles) {
  const src = fs.readFileSync(f, "utf8");
  importRe.lastIndex = 0;
  let m;
  while ((m = importRe.exec(src)) !== null) {
    if (resolvesToRoot(f, m[1])) leftovers.push(path.relative(R, f).replace(/\\/g, "/") + " -> " + m[1]);
  }
}
log.push("RUNTIME_IMPORTS_STILL_POINTING_AT_ROOT=" + leftovers.length);
leftovers.forEach(x => log.push("  LEFTOVER " + x));
// 5) if no runtime leftovers, remove the remaining root lib/ and components/ trees
if (leftovers.length === 0) {
  fs.rmSync(P("lib"), { recursive: true, force: true });
  fs.rmSync(P("components"), { recursive: true, force: true });
  fs.rmSync(P("src/app"), { recursive: true, force: true });
  log.push("REMOVED root lib/ components/ src/app/ (no runtime imports remain)");
} else {
  log.push("KEPT root lib/components because leftovers exist");
}
console.log("=== TOPOLOGY PURGE ===");
console.log(log.join("\n"));