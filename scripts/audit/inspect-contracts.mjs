import fs from "node:fs";
import path from "node:path";
const root = process.cwd();
const SKIP = new Set([
  "node_modules", ".next", ".git", ".archive", ".gameport-backups",
  "logs", "coverage", "dist", "build", "test-results", "playwright-report",
]);
const AUTH_PATTERN = /getSessionUser|getCheckedSessionUser|requireRealSteam|requireAdmin|resolveAdmin|isOwnerOfServer|verifyKey/;
const MUTATION = /export\s+(?:async\s+)?function\s+(POST|PUT|PATCH|DELETE)/;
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
function read(p) {
  try {
    return fs.readFileSync(p, "utf8");
  } catch {
    return "";
  }
}
function redact(text) {
  return String(text)
    .replace(/(password|secret|token|apiKey|api_key)(\s*[:=]\s*)"(?:[^"\\]|\\.)*"/gi, '$1$2"[REDACTED]"')
    .replace(/(password|secret|token|apiKey|api_key)(\s*[:=]\s*)'(?:[^'\\]|\\.)*'/gi, "$1$2'[REDACTED]'");
}
const files = walk(root);
const tsFiles = files.filter((f) => /\.(ts|tsx)$/.test(f));
const libFiles = tsFiles.filter((f) => rel(f).startsWith("src/lib/"));
const routeFiles = tsFiles.filter((f) => rel(f).startsWith("app/api/") && /route\.tsx?$/.test(f));
const exportMap = libFiles.map((file) => ({
  file: rel(file),
  signatures: read(file).split(/\r?\n/).filter((l) => /^export\s/.test(l)).map((l) => l.trim()),
}));
const coverage = [];
for (const file of routeFiles) {
  const r = rel(file);
  const content = read(file);
  const methods = [...content.matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)/g)].map((m) => m[1]);
  const isMutation = MUTATION.test(content);
  const isAdmin = r.includes("/api/admin/");
  const isWebhook = r.includes("/webhooks/");
  const isCron = r.includes("/api/cron/");
  const entry = {
    route: r,
    methods: methods.join(",") || "unknown",
    mutation: isMutation,
    rateLimit: /security\/rate-limit/.test(content),
    zod: /from\s+["']zod["']/.test(content),
    auth: AUTH_PATTERN.test(content),
    rawSql: /sql\.raw\(/.test(content),
    cronSecret: /CRON_SECRET/.test(content),
    signatureCheck: /signature|Signature|hmac|HMAC|createHash|md5|MD5/.test(content),
    flags: [],
  };
  if (isMutation && !entry.rateLimit) entry.flags.push("MUTATION_NO_RATE_LIMIT");
  if (isMutation && !entry.zod) entry.flags.push("MUTATION_NO_ZOD");
  if (isAdmin && !entry.auth) entry.flags.push("ADMIN_NO_AUTH_DETECTED");
  if (entry.rawSql) entry.flags.push("RAW_SQL");
  if (isWebhook && !entry.signatureCheck) entry.flags.push("WEBHOOK_NO_SIGNATURE");
  if (isCron && !entry.cronSecret) entry.flags.push("CRON_NO_SECRET");
  coverage.push(entry);
}
const schemaSource = read(path.join(root, "packages/db/src/schema/index.ts"));
const tables = [...schemaSource.matchAll(/export\s+const\s+(\w+)\s*=\s*pgTable\(\s*["']([^"']+)["']/g)].map((m) => ({
  export: m[1],
  table: m[2],
}));
const anyUsage = [];
const nativeDialogs = [];
for (const file of tsFiles) {
  const r = rel(file);
  const lines = read(file).split(/\r?\n/);
  lines.forEach((line, index) => {
    if (/:\s*any\b|<any>|as any\b/.test(line)) anyUsage.push(r + ":" + String(index + 1));
    if (/\b(prompt|confirm)\s*\(/.test(line) && r.startsWith("src/components")) {
      nativeDialogs.push(r + ":" + String(index + 1));
    }
  });
}
const flagged = coverage.filter((c) => c.flags.length > 0);
const report = {
  generatedAt: new Date().toISOString(),
  libModules: libFiles.length,
  routes: routeFiles.length,
  withRateLimit: coverage.filter((c) => c.rateLimit).length,
  withZod: coverage.filter((c) => c.zod).length,
  withAuth: coverage.filter((c) => c.auth).length,
  tables: tables.length,
  flaggedCount: flagged.length,
  coverage,
  anyUsage,
  nativeDialogs,
};
fs.mkdirSync(path.join(root, "logs"), { recursive: true });
fs.mkdirSync(path.join(root, "docs"), { recursive: true });
fs.writeFileSync(path.join(root, "logs", "contracts.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
const md = [];
md.push("# GAMEPORT Contracts v2 (read-only)");
md.push("");
md.push("Generated: " + report.generatedAt);
md.push("");
md.push("Auth detector now includes requireAdmin, isOwnerOfServer, verifyKey (previous version produced false negatives).");
md.push("");
md.push("## Summary");
md.push("- lib modules: " + String(report.libModules));
md.push("- api routes: " + String(report.routes));
md.push("- with rate limit: " + String(report.withRateLimit));
md.push("- with zod: " + String(report.withZod));
md.push("- with auth guard: " + String(report.withAuth));
md.push("- db tables: " + String(report.tables));
md.push("- flagged routes: " + String(report.flaggedCount));
md.push("");
md.push("## Flagged routes");
md.push("");
md.push("| Route | Methods | Flags |");
md.push("|---|---|---|");
for (const c of flagged) md.push("| " + c.route + " | " + c.methods + " | " + c.flags.join(" ") + " |");
md.push("");
md.push("## Full coverage");
md.push("");
md.push("| Route | Methods | RateLimit | Zod | Auth | RawSQL |");
md.push("|---|---|---|---|---|---|");
for (const c of coverage) {
  md.push("| " + c.route + " | " + c.methods + " | " + (c.rateLimit ? "yes" : "NO") + " | " + (c.zod ? "yes" : "NO") + " | " + (c.auth ? "yes" : "NO") + " | " + (c.rawSql ? "YES" : "no") + " |");
}
md.push("");
md.push("## DB tables");
md.push("");
md.push("| Export | Table |");
md.push("|---|---|");
for (const t of tables) md.push("| " + t.export + " | " + t.table + " |");
md.push("");
md.push("## Strict-TS violations (any)");
md.push("");
for (const item of anyUsage) md.push("- " + item);
md.push("");
md.push("## Native dialogs in components");
md.push("");
for (const item of nativeDialogs) md.push("- " + item);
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
fs.writeFileSync(path.join(root, "docs", "CONTRACTS.md"), md.join("\n") + "\n", "utf8");
fs.writeFileSync(path.join(root, "docs", "SCHEMA-SNAPSHOT.md"), "# GAMEPORT Schema Snapshot\n\n```ts\n" + redact(schemaSource) + "\n```\n", "utf8");
const audit = [];
audit.push("# GAMEPORT Route Audit (source of flagged routes)");
audit.push("");
audit.push("Generated: " + report.generatedAt);
audit.push("");
for (const c of flagged.slice(0, 22)) {
  const source = read(path.join(root, c.route));
  const lines = source.split(/\r?\n/);
  const body = lines.length > 240 ? lines.slice(0, 240).join("\n") + "\n\n... truncated ..." : source;
  audit.push("## " + c.route);
  audit.push("");
  audit.push("Flags: " + c.flags.join(" "));
  audit.push("");
  audit.push("```ts");
  audit.push(redact(body));
  audit.push("```");
  audit.push("");
}
fs.writeFileSync(path.join(root, "docs", "ROUTE-AUDIT.md"), audit.join("\n") + "\n", "utf8");
console.log("CONTRACTS V2");
console.log("routes=" + String(report.routes) + " rateLimit=" + String(report.withRateLimit) + " zod=" + String(report.withZod) + " auth=" + String(report.withAuth) + " flagged=" + String(report.flaggedCount) + " any=" + String(anyUsage.length));
console.log("Reports: docs/CONTRACTS.md, docs/ROUTE-AUDIT.md, docs/SCHEMA-SNAPSHOT.md");