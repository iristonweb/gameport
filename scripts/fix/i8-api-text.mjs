import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i8-api-text");
fs.mkdirSync(BK, { recursive: true });
const nobom = s => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
const P = p => path.join(R, p);
const exists = p => fs.existsSync(P(p));
const rd = p => fs.readFileSync(P(p), "utf8");
const wr = (p, s) => {
  fs.mkdirSync(path.dirname(P(p)), { recursive: true });
  fs.writeFileSync(P(p), s, "utf8");
};
function bk(p) {
  if (!exists(p)) return;
  const d = path.join(BK, p.replace(/[\\/:*?"<>|[\]]/g, "_"));
  fs.mkdirSync(path.dirname(d), { recursive: true });
  fs.copyFileSync(P(p), d);
}
const SKIP_DIRS = new Set([
  "node_modules", ".next", ".git", ".archive", ".gameport-backups",
  "logs", "coverage", "dist", "build", "playwright-report", "test-results",
]);
function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name)) walk(full, files);
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(e.name)) {
      files.push(path.relative(R, full).replace(/\\/g, "/"));
    }
  }
  return files;
}
const SOURCE_DIRS = ["app", "src", "components", "lib", "packages/db/src", "packages/worker/src"];
const codeFiles = [];
for (const d of SOURCE_DIRS) walk(P(d), codeFiles);
const CP1252 = new Map([
  [0x20AC, 0x80], [0x201A, 0x82], [0x0192, 0x83], [0x201E, 0x84], [0x2026, 0x85],
  [0x2020, 0x86], [0x2021, 0x87], [0x02C6, 0x88], [0x2030, 0x89], [0x0160, 0x8A],
  [0x2039, 0x8B], [0x0152, 0x8C], [0x017D, 0x8E], [0x2018, 0x91], [0x2019, 0x92],
  [0x201C, 0x93], [0x201D, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97],
  [0x02DC, 0x98], [0x2122, 0x99], [0x0161, 0x9A], [0x203A, 0x9B], [0x0153, 0x9C],
  [0x017E, 0x9E], [0x0178, 0x9F],
]);
const HIGH_MARKER = /[\u00D0\u00D1\u00C2\u00C3\u00E2]/u;
const CYR = /[\u0400-\u04FF]/u;
const SEG_RE = /[^\u0400-\u04FF\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF\u{1F300}-\u{1FAFF}\u2500-\u257F]{4,}/gu;
function toCp1252Bytes(s) {
  const out = [];
  for (const ch of s) {
    const code = ch.codePointAt(0);
    if (code < 0x100) out.push(code);
    else if (CP1252.has(code)) out.push(CP1252.get(code));
    else return null;
  }
  return Buffer.from(out);
}
function repairSegment(seg) {
  if (!HIGH_MARKER.test(seg)) return seg;
  const bytes = toCp1252Bytes(seg);
  if (!bytes) return seg;
  const decoded = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  if (decoded && !/\uFFFD/.test(decoded) && CYR.test(decoded)) return decoded;
  return seg;
}
function repairText(s) {
  return s
    .split(/\r?\n/)
    .map(line => line.replace(SEG_RE, repairSegment))
    .join("\n");
}
const STRING_REPL = [
  ["hover:text-[#0D1110]", "hover:text-[#FF6A00]"],
  ["focus:border-[#0D1110]", "focus:border-[#FF6A00]"],
  ["hover:border-[#0D1110]", "hover:border-[#FF6A00]"],
  ["bg-[#0D1110] p-6 text-[white]", "bg-[#121214] p-6 text-white ring-1 ring-white/10"],
  ["bg-[#0D1110]", "bg-[#121214]"],
  ["from-[#0D1110]", "from-[#0A0A0B]"],
  ["via-[#0D1110]", "via-[#0A0A0B]"],
  ["to-[#0D1110]", "to-[#0A0A0B]"],
  ["text-[#0D1110]", "text-[#0A0A0B]"],
  ["border-[#0D1110]", "border-[#FF6A00]/40"],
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
const REGEX_REPL = [
  [/(?<![\w\/-])hover:bg-white(?![\/\w])/g, "hover:bg-white/5"],
  [/(?<![\w\/-])bg-white(?![\/\w])/g, "bg-[#121214]"],
];
function cleanBrand(s) {
  let out = s;
  for (const [a, b] of STRING_REPL) out = out.split(a).join(b);
  for (const [re, b] of REGEX_REPL) out = out.replace(re, b);
  return out;
}
let textChanged = 0;
for (const f of codeFiles) {
  const before = nobom(rd(f));
  let after = repairText(before);
  after = cleanBrand(after);
  if (after !== before) {
    bk(f);
    wr(f, after);
    textChanged++;
  }
}
const HIGH_RESIDUAL_RE = /(?:[\u00D0\u00D1\u00C2\u00C3][\u0080-\uFFFF]|\u00E2\u20AC|\u00C3\u00A9|\u00C3\u00A8|\u00C3\u00AB|\u00C3\u201A|\u00C3\u0085|\u00C3\u0082)/g;
function firstHighSample(s) {
  const lines = s.split(/\r?\n/);
  for (const l of lines) {
    HIGH_RESIDUAL_RE.lastIndex = 0;
    if (HIGH_RESIDUAL_RE.test(l)) return l.trim().slice(0, 180);
  }
  return "";
}
const residual = [];
for (const f of codeFiles) {
  const s = nobom(rd(f));
  HIGH_RESIDUAL_RE.lastIndex = 0;
  const matches = s.match(HIGH_RESIDUAL_RE) || [];
  if (matches.length) {
    residual.push({ f, count: matches.length, sample: firstHighSample(s) });
  }
}
function injectImport(src, line) {
  if (src.includes(line)) return src;
  const lines = src.split(/\r?\n/);
  let insertAt = 0;
  if (/^['"]use (server|client)['"]/.test(lines[0] ?? "")) insertAt = 1;
  let last = -1;
  for (let i = insertAt; i < lines.length; i++) {
    if (/^import\s/.test(lines[i])) last = i;
  }
  if (last >= 0) lines.splice(last + 1, 0, line);
  else lines.splice(insertAt, 0, line);
  return lines.join("\n");
}
const apiFiles = codeFiles.filter(f => /^app\/api\/v1\.1\/.+\/route\.ts$/.test(f));
const EXCLUDED_API = /(\/admin\/|\/auth\/|\/me\/|\/cron\/|\/webhooks\/|\/deploy\/|\/diag\/)/;
const apiTargets = apiFiles.filter(f => !EXCLUDED_API.test(f));
const FUNC_GET_RE = /export async function GET\((\w+):\s*NextRequest[^)]*\)\s*(?::[^{]+)?\{/g;
const ARROW_GET_RE = /export const GET = async \((\w+):\s*NextRequest[^)]*\)\s*(?::[^=]+)?=>\s*\{/g;
const apiPatched = [];
const apiSkipped = [];
for (const f of apiTargets) {
  let s = nobom(rd(f));
  if (/rateLimit\s*\(/.test(s)) {
    apiSkipped.push(f + " (already rate limited)");
    continue;
  }
  FUNC_GET_RE.lastIndex = 0;
  ARROW_GET_RE.lastIndex = 0;
  const hasFunc = FUNC_GET_RE.test(s);
  const hasArrow = ARROW_GET_RE.test(s);
  if (!hasFunc && !hasArrow) {
    apiSkipped.push(f + " (no typed GET req)");
    continue;
  }
  const routeKey = f
    .replace(/^app\//, "")
    .replace(/\/route\.ts$/, "")
    .replace(/[^a-zA-Z0-9]+/g, ":");
  if (!s.includes("@/lib/security/rate-limit")) {
    s = injectImport(s, 'import { rateLimit, sha256 } from "@/lib/security/rate-limit";');
  }
  if (!/\bNextResponse\b/.test(s)) {
    s = injectImport(s, 'import { NextResponse } from "next/server";');
  }
  const makeGuard = (param) =>
    `\n  const ${param}Ip = ${param}.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";\n` +
    `  if (!(await rateLimit("api:v1.1:${routeKey}:" + sha256(${param}Ip), 120, 60000))) {\n` +
    `    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });\n` +
    `  }\n`;
  if (hasFunc) {
    FUNC_GET_RE.lastIndex = 0;
    s = s.replace(FUNC_GET_RE, (m, p) => m + makeGuard(p));
  }
  if (hasArrow) {
    ARROW_GET_RE.lastIndex = 0;
    s = s.replace(ARROW_GET_RE, (m, p) => m + makeGuard(p));
  }
  bk(f);
  wr(f, s);
  apiPatched.push(f);
}
if (exists("docs/API-V1.1.md")) bk("docs/API-V1.1.md");
const inv = apiFiles.map(f => {
  const c = nobom(rd(f));
  const url = "/" + f.replace(/^app\//, "").replace(/\/route\.ts$/, "");
  const methods = [...new Set([...c.matchAll(/export async function (GET|POST|PUT|PATCH|DELETE)/g)].map(m => m[1]))];
  const flags = [];
  if (/getSessionUser|getCheckedSessionUser/.test(c)) flags.push("session");
  if (/verifyKey|serverApiKeys|X-Api-Key/i.test(c)) flags.push("apikey");
  if (/hmac|signature|X-Signature/i.test(c)) flags.push("hmac");
  if (/rateLimit/.test(c)) flags.push("rate");
  if (/z\.object|safeParse|z\.uuid|z\.string/.test(c)) flags.push("zod");
  return { url, methods: methods.length ? methods : ["?"], flags: flags.length ? flags : ["public"] };
}).sort((a, b) => a.url.localeCompare(b.url));
const md = [
  "# GAMEPORT REST API inventory (generated)",
  "",
  "Generated: " + new Date().toISOString(),
  "",
  "This file is generated from real route files under `app/api/**/route.ts`.",
  "It is the source of truth for API surface, auth signals, rate limits and missing guards.",
  "",
  "| Methods | Path | Signals |",
  "|---|---|---|",
  ...inv.map(r => "| " + r.methods.join(", ") + " | `" + r.url + "` | " + r.flags.join(", ") + " |"),
  "",
  "## Public v1.1 routes patched with anonymous rate limit in I8",
  "",
  ...apiPatched.map(f => "- `" + f.replace(/^app\//, "/").replace(/\/route\.ts$/, "") + "`"),
  "",
  "## Mutation endpoints without explicit session/apikey signal",
  "",
  ...inv
    .filter(r => r.methods.some(m => m !== "GET") && !r.flags.includes("session") && !r.flags.includes("apikey"))
    .map(r => "- `" + r.url + "` (" + r.methods.join(", ") + ")"),
  "",
  "## Read endpoints without rate limit signal",
  "",
  ...inv
    .filter(r => r.methods.includes("GET") && !r.flags.includes("rate"))
    .map(r => "- `" + r.url + "`"),
  "",
  "## API routes skipped by I8 guard injection",
  "",
  ...apiSkipped.map(x => "- " + x),
  ""
].join("\n");
wr("docs/API-V1.1.md", md);
console.log("=== I8 HIGH-RISK TEXT + API RATE LIMIT ===");
console.log("code_files_scanned=" + codeFiles.length);
console.log("text_repaired_files=" + textChanged);
console.log("api_targets=" + apiTargets.length);
console.log("api_rate_limited=" + apiPatched.length);
console.log("api_skipped=" + apiSkipped.length);
console.log("remaining_high_risk_files=" + residual.length);
console.log("");
if (residual.length) {
  console.log("--- REMAINING HIGH-RISK SAMPLES (top 30) ---");
  for (const r of residual.sort((a,b)=>b.count-a.count).slice(0,30)) {
    console.log("  " + r.f + " count=" + r.count + " sample=" + r.sample);
  }
  console.log("");
}
if (apiPatched.length) {
  console.log("--- API RATE LIMITED ---");
  for (const f of apiPatched.slice(0, 40)) console.log("  " + f);
  console.log("");
}
if (apiSkipped.length) {
  console.log("--- API SKIPPED (top 40) ---");
  for (const f of apiSkipped.slice(0, 40)) console.log("  " + f);
  console.log("");
}
console.log("docs/API-V1.1.md regenerated=true");