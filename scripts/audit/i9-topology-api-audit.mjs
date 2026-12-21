import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const P = p => path.join(R, p);
const exists = p => fs.existsSync(P(p));
const rd = p => fs.readFileSync(P(p), "utf8");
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
const liveDirs = ["app", "src", "packages", "workers", "tests"];
const liveFiles = [];
for (const d of liveDirs) walk(P(d), liveFiles);
const rootLegacyDirs = ["lib", "components", "src/app"];
const rootLegacyFiles = [];
for (const d of rootLegacyDirs) walk(P(d), rootLegacyFiles);
console.log("\n=== FILE INVENTORY ===");
console.log("live_source_files=" + liveFiles.length);
console.log("root_legacy_candidate_files=" + rootLegacyFiles.length);
console.log("\n=== ROOT LEGACY SAMPLES ===");
for (const f of rootLegacyFiles.slice(0, 120)) console.log("  " + f);
if (rootLegacyFiles.length > 120) console.log("  ... +" + (rootLegacyFiles.length - 120));
console.log("\n=== LIVE IMPORTS INTO ROOT lib/ OR components/ ===");
const importRe = /(?:from|require\s*\()\s*["']([^"']+)["']/g;
const badImports = [];
for (const file of liveFiles) {
  const src = nobom(rd(file));
  importRe.lastIndex = 0;
  let m;
  while ((m = importRe.exec(src)) !== null) {
    const spec = m[1];
    if (!spec.startsWith(".")) continue;
    const resolved = path
      .normalize(path.join(path.dirname(file), spec))
      .replace(/\\/g, "/");
    if (
      resolved === "lib" ||
      resolved === "components" ||
      resolved.startsWith("lib/") ||
      resolved.startsWith("components/")
    ) {
      const line = src.slice(0, m.index).split(/\r?\n/).length;
      badImports.push({ file, line, spec, resolved });
    }
  }
}
if (badImports.length === 0) {
  console.log("  none");
} else {
  for (const b of badImports.slice(0, 200)) {
    console.log("  " + b.file + ":" + b.line + " -> " + b.spec + "  resolves=" + b.resolved);
  }
  if (badImports.length > 200) console.log("  ... +" + (badImports.length - 200));
}
function listExports(file) {
  if (!exists(file)) {
    console.log("MISSING " + file);
    return;
  }
  const src = nobom(rd(file));
  const re = /export\s+(?:default\s+)?(?:async\s+)?(?:function|const|let|var|class|type|interface|enum)\s+([A-Za-z0-9_$]+)/g;
  const names = [...src.matchAll(re)].map(x => x[1]);
  const defaultExport = /export\s+default\s+/.test(src);
  console.log("\n--- EXPORTS " + file + " ---");
  console.log("  default=" + (defaultExport ? "yes" : "no"));
  console.log("  named=" + (names.length ? names.join(", ") : "(none)"));
}
function head(file, n = 160) {
  if (!exists(file)) {
    console.log("\n--- HEAD " + file + " ---\nMISSING");
    return;
  }
  const src = nobom(rd(file));
  const lines = src.split(/\r?\n/);
  console.log("\n--- HEAD " + file + " ---");
  for (let i = 0; i < Math.min(n, lines.length); i++) {
    console.log((i + 1) + ": " + lines[i]);
  }
  if (lines.length > n) console.log("... truncated, total_lines=" + lines.length);
}
const keyFiles = [
  "src/lib/apikeys.ts",
  "src/lib/security/rate-limit.ts",
  "lib/security/hmac.ts",
  "lib/security/rate-limit.ts",
  "lib/security/sanitize.ts",
  "lib/validation/zod-schemas.ts",
  "app/api/v1.1/server/apikeys/route.ts",
  "app/api/v1.1/webhooks/robokassa/route.ts",
  "src/lib/payments/robokassa.ts",
  "src/lib/payments/index.ts",
  "src/lib/auth/session.ts",
  "src/lib/auth/session-server.ts",
  "src/lib/admin.ts",
  "src/lib/admin-auth.ts",
  "proxy.ts",
  "middleware.ts",
];
for (const f of keyFiles) listExports(f);
for (const f of [
  "src/lib/apikeys.ts",
  "src/lib/security/rate-limit.ts",
  "lib/security/hmac.ts",
  "app/api/v1.1/server/apikeys/route.ts",
  "app/api/v1.1/webhooks/robokassa/route.ts",
]) {
  head(f, 180);
}
console.log("\n=== ENV NAMES ONLY (NO VALUES) ===");
if (exists(".env.local")) {
  const env = nobom(rd(".env.local"));
  const names = [...env.matchAll(/^\s*([A-Z0-9_]+)\s*=/gm)].map(x => x[1]);
  const interesting = names.filter(n =>
    /API|KEY|HMAC|SIGN|SECRET|TOKEN|ROBOKASSA|STEAM|DISCORD|TELEGRAM|CRON|WORKER|RCON|RATE|UPSTASH|REDIS|AUTH|SMTP|DATABASE|DIRECT/i.test(n)
  );
  console.log("  total_names=" + names.length);
  console.log("  interesting=" + interesting.join(", "));
} else {
  console.log("  .env.local missing");
}
console.log("\n=== DOCS API GAPS ===");
if (exists("docs/API-V1.1.md")) {
  const doc = nobom(rd("docs/API-V1.1.md"));
  const i = doc.indexOf("## Remaining gaps");
  if (i >= 0) {
    console.log(doc.slice(i, Math.min(doc.length, i + 5000)));
  } else {
    console.log("  no Remaining gaps section");
  }
} else {
  console.log("  docs/API-V1.1.md missing");
}
console.log("\n=== CURRENT BRANCH VS OLD AUDIT NOTES ===");
console.log("Old audit files referenced main branch and root lib/components. Current branch is i1-visual-core.");
console.log("Known already-fixed on this branch: fonts/tokens, brand palette, RCON columns, claims, payment atomicity, rating, antifraud, public throttling, archive/backups/logs purge from index.");
console.log("Still open: root legacy topology, real API-key enforcement, HMAC usage, OpenAPI/docs parity, temp ESLint replacement.");