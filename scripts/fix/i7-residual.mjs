import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i7-residual");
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
const SUSPECT = /[\u0080-\u00FF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013\u2014\u2018\u2019\u201A\u201C\u201D\u201E\u2020\u2021\u2022\u2026\u2030\u2039\u203A\u2122]/;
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
  if (!SUSPECT.test(seg)) return seg;
  const bytes = toCp1252Bytes(seg);
  if (!bytes) return seg;
  const decoded = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  if (decoded && !/\uFFFD/.test(decoded) && /[\u0400-\u04FF]/.test(decoded)) return decoded;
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
  [/hover:bg-white(?!\/)/g, "hover:bg-white/5"],
  [/bg-white(?!\/)/g, "bg-[#121214]"],
];
function cleanBrand(s) {
  let out = s;
  for (const [a, b] of STRING_REPL) out = out.split(a).join(b);
  for (const [re, b] of REGEX_REPL) out = out.replace(re, b);
  return out;
}
let changedFiles = 0;
for (const f of codeFiles) {
  const before = nobom(rd(f));
  let after = repairText(before);
  after = cleanBrand(after);
  if (after !== before) {
    bk(f);
    wr(f, after);
    changedFiles++;
  }
}
const gitLines = [
  ".gameport-backups/",
  "logs/",
  ".archive/",
  "*.bak",
  "*.disabled",
  "*.proposed",
  "typecheck-errors.log",
  ".vercel/output/",
  "tsconfig.tsbuildinfo",
];
if (exists(".gitignore")) {
  bk(".gitignore");
  let g = nobom(rd(".gitignore")).replace(/\s*$/, "\n");
  for (const line of gitLines) {
    if (!g.split(/\r?\n/).includes(line)) g += line + "\n";
  }
  wr(".gitignore", g);
} else {
  wr(".gitignore", gitLines.join("\n") + "\n");
}
const apiFiles = codeFiles.filter(f => /^app\/api\/.+\/route\.ts$/.test(f));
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
  "Do not treat older handwritten docs as authoritative until this inventory is mirrored there.",
  "",
  "| Methods | Path | Signals |",
  "|---|---|---|",
  ...inv.map(r => "| " + r.methods.join(", ") + " | `" + r.url + "` | " + r.flags.join(", ") + " |"),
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
  ""
].join("\n");
wr("docs/API-V1.1.md", md);
const BAD_HEX = /#0D1110|#F59E0B|#10B981|#34D399|#059669|#d8ff5e|#C9F24D|#0E2A1F|#F2F1EA|#16241C|#B45309|#38BDF8|#4CC3FF|#2A312B/gi;
const WHITE = /bg-\[white\]|border-\[white\]|text-\[white\]|(?<![\w\/-])bg-white(?![\/\w])/g;
const MOJI = /[\u0080-\u00FF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013\u2014\u2018\u2019\u201A\u201C\u201D\u201E\u2020\u2021\u2022\u2026\u2030\u2039\u203A\u2122]/g;
const residual = [];
for (const f of codeFiles) {
  const s = nobom(rd(f));
  const hex = (s.match(BAD_HEX) || []).length;
  const white = (s.match(WHITE) || []).length;
  const moji = (s.match(MOJI) || []).length;
  if (hex || white || moji) residual.push({ f, hex, white, moji });
}
console.log("=== I7 RESIDUAL CLEANUP ===");
console.log("code_files_scanned=" + codeFiles.length);
console.log("changed_files=" + changedFiles);
console.log("api_routes=" + inv.length);
console.log("gitignore_updated=true");
console.log("docs/API-V1.1.md regenerated=true");
console.log("");
console.log("=== RESIDUAL COUNTS (top 40) ===");
for (const r of residual.sort((a,b)=>(b.hex+b.white+b.moji)-(a.hex+a.white+a.moji)).slice(0,40)) {
  console.log("  " + r.f + " hex=" + r.hex + " white=" + r.white + " moji=" + r.moji);
}
console.log("");
console.log("Note: moji count may include legitimate typographic dashes/quotes; inspect only if UI text looks broken.");