import fs from "node:fs";
import path from "node:path";
const root = process.cwd();
const SKIP = new Set([
  "node_modules", ".next", ".git", ".archive", ".gameport-backups",
  "logs", "coverage", "dist", "build", "test-results", "playwright-report",
]);
function walk(dir, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP.has(entry.name)) walk(full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}
const rel = (p) => path.relative(root, p).replace(/\\/g, "/");
const read = (p) => {
  try {
    return fs.readFileSync(p, "utf8");
  } catch {
    return "";
  }
};
function redact(text) {
  return String(text).replace(
    /((?:password|secret|token|apiKey|api_key)\s*[:=]\s*)(["'])[^\2]*?\2/gi,
    "$1$2[REDACTED]$2"
  );
}
const files = walk(root);
const tsFiles = files.filter((f) => /\.(ts|tsx)$/.test(f));
const libFiles = tsFiles.filter((f) => rel(f).startsWith("src/lib/"));
const routeFiles = tsFiles.filter((f) => rel(f).startsWith("app/api/") && /route\.tsx?$/.test(f));
const exportMap = [];
for (const file of libFiles) {
  const content = read(file);
  const signatures = content
    .split(/\r?\n/)
    .filter((line) => /^export\s/.test(line))
    .map((line) => line.trim());
  exportMap.push({ file: rel(file), signatures });
}
const routeCoverage = [];
for (const file of routeFiles) {
  const content = read(file);
  const methods = [...content.matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)/g)].map((m) => m[1]);
  routeCoverage.push({
    route: rel(file),
    methods: methods.join(",") || "unknown",
    rateLimit: /security\/rate-limit/.test(content),
    zod: /from\s+["']zod["']/.test(content),
    auth: /getSessionUser|requireRealSteam|getCheckedSessionUser|resolveAdmin/.test(content),
    rawSql: /sql\.raw|\.execute\(\s*sql`/.test(content),
  });
}
const schemaPath = "packages/db/src/schema/index.ts";
const schemaSource = read(path.join(root, schemaPath));
const tables = [...schemaSource.matchAll(/export\s+const\s+(\w+)\s*=\s*pgTable\(\s*["']([^"']+)["']/g)].map((m) => ({
  export: m[1],
  table: m[2],
}));
const anyUsage = [];
const rawSqlUsage = [];
const htmlSinks = [];
for (const file of tsFiles) {
  const r = rel(file);
  if (r.startsWith(".archive")) continue;
  const lines = read(file).split(/\r?\n/);
  lines.forEach((line, index) => {
    if (/:\s*any\b|<any>|as any\b/.test(line)) anyUsage.push(r + ":" + (index + 1));
    if (/sql\.raw\(/.test(line)) rawSqlUsage.push(r + ":" + (index + 1));
    if (/dangerouslySetInnerHTML/.test(line)) htmlSinks.push(r + ":" + (index + 1));
    if (/\b(prompt|confirm)\s*\(/.test(line) && r.startsWith("src/components")) {
      htmlSinks.push(r + ":" + (index + 1) + " [native-dialog]");
    }
  });
}
const rateLimitSource = read(path.join(root, "src/lib/security/rate-limit.ts"));
const report = {
  generatedAt: new Date().toISOString(),
  libModuleCount: libFiles.length,
  routeCount: routeFiles.length,
  routesWithRateLimit: routeCoverage.filter((r) => r.rateLimit).length,
  routesWithZod: routeCoverage.filter((r) => r.zod).length,
  routesWithAuth: routeCoverage.filter((r) => r.auth).length,
  tables,
  routeCoverage,
  exportMap,
  anyUsage,
  rawSqlUsage,
  htmlSinks,
};
fs.mkdirSync(path.join(root, "logs"), { recursive: true });
fs.mkdirSync(path.join(root, "docs"), { recursive: true });
fs.writeFileSync(path.join(root, "logs", "contracts.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
const md = [];
md.push("# GAMEPORT Contracts (read-only inspection)");
md.push("");
md.push("Generated: " + report.generatedAt);
md.push("");
md.push("## Summary");
md.push("- lib modules: " + report.libModuleCount);
md.push("- api routes: " + report.routeCount);
md.push("- routes with rate limit: " + report.routesWithRateLimit);
md.push("- routes with zod: " + report.routesWithZod);
md.push("- routes with auth guard: " + report.routesWithAuth);
md.push("- db tables: " + tables.length);
md.push("");
md.push("## src/lib/security/rate-limit.ts (authoritative contract)");
md.push("");
md.push("```ts");
md.push(redact(rateLimitSource));
md.push("```");
md.push("");
md.push("## DB tables");
md.push("");
md.push("| Export | Table |");
md.push("|---|---|");
for (const t of tables) md.push("| " + t.export + " | " + t.table + " |");
md.push("");
md.push("## Route coverage");
md.push("");
md.push("| Route | Methods | RateLimit | Zod | Auth | RawSQL |");
md.push("|---|---|---|---|---|---|");
for (const r of routeCoverage) {
  md.push("| " + r.route + " | " + r.methods + " | " + (r.rateLimit ? "yes" : "NO") + " | " + (r.zod ? "yes" : "NO") + " | " + (r.auth ? "yes" : "NO") + " | " + (r.rawSql ? "YES" : "no") + " |");
}
md.push("");
md.push("## Lib export signatures");
md.push("");
for (const entry of exportMap) {
  md.push("### " + entry.file);
  md.push("");
  md.push("```ts");
  for (const sig of entry.signatures) md.push(redact(sig));
  md.push("```");
  md.push("");
}
md.push("## Strict-TS violations (any)");
md.push("");
for (const item of anyUsage) md.push("- " + item);
md.push("");
md.push("## Raw SQL");
md.push("");
for (const item of rawSqlUsage) md.push("- " + item);
md.push("");
md.push("## HTML sinks / native dialogs");
md.push("");
for (const item of htmlSinks) md.push("- " + item);
md.push("");
fs.writeFileSync(path.join(root, "docs", "CONTRACTS.md"), md.join("\n") + "\n", "utf8");
fs.writeFileSync(
  path.join(root, "docs", "SCHEMA-SNAPSHOT.md"),
  "# GAMEPORT Schema Snapshot\n\n```ts\n" + redact(schemaSource) + "\n```\n",
  "utf8"
);
console.log("CONTRACTS");
console.log("libModules=" + report.libModuleCount + " routes=" + report.routeCount + " rateLimit=" + report.routesWithRateLimit + " zod=" + report.routesWithZod + " auth=" + report.routesWithAuth + " tables=" + tables.length);
console.log("Reports: docs/CONTRACTS.md, docs/SCHEMA-SNAPSHOT.md, logs/contracts.json");