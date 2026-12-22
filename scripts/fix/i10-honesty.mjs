import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i10-honesty");
fs.mkdirSync(BK, { recursive: true });
const nobom = s => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
const P = p => path.join(R, p);
const exists = p => fs.existsSync(P(p));
const rd = p => fs.readFileSync(P(p), "utf8");
const wr = (p, s) => { fs.mkdirSync(path.dirname(P(p)), { recursive: true }); fs.writeFileSync(P(p), s, "utf8"); };
function bk(p) {
  if (!exists(p)) return;
  const d = path.join(BK, p.replace(/[\\/:*?"<>|[\]]/g, "_"));
  fs.mkdirSync(path.dirname(d), { recursive: true });
  fs.copyFileSync(P(p), d);
}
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
const out = [];
const warn = [];
/* ---------- 1. /deploy: gate infrastructure metadata ---------- */
const DEPLOY = `import { NextRequest, NextResponse } from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// gp:internal-secret
function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get("x-cron-secret");
  const bearer = req.headers.get("authorization");
  const provided = header ?? (bearer?.startsWith("Bearer ") ? bearer.slice(7).trim() : null);
  if (!provided || provided.length !== secret.length) return false;
  let diff = 0;
  for (let i = 0; i < secret.length; i++) {
    diff |= provided.charCodeAt(i) ^ secret.charCodeAt(i);
  }
  return diff === 0;
}
export async function GET(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  return NextResponse.json({
    ok: true,
    sha: process.env.VERCEL_GIT_COMMIT_SHA ?? null,
    deploymentId: process.env.VERCEL_DEPLOYMENT_ID ?? null,
    region: process.env.VERCEL_REGION ?? null,
  });
}
`;
bk("app/api/v1.1/deploy/route.ts");
wr("app/api/v1.1/deploy/route.ts", DEPLOY);
out.push("app/api/v1.1/deploy/route.ts gated: CRON_SECRET via x-cron-secret / Bearer, fail-closed when unset");
/* ---------- 2. normalize doubled rate bucket in search ---------- */
const SEARCH = "app/api/v1.1/search/route.ts";
if (exists(SEARCH)) {
  const s0 = nobom(rd(SEARCH));
  const bad = '"api:v1.1:api:v1:1:search:"';
  if (s0.includes(bad)) {
    bk(SEARCH);
    wr(SEARCH, s0.split(bad).join('"api:v1.1:search:"'));
    out.push(SEARCH + " bucket normalized (api:v1.1:api:v1:1:search: -> api:v1.1:search:)");
  } else {
    out.push(SEARCH + " bucket already clean");
  }
} else {
  warn.push("missing " + SEARCH);
}
/* ---------- 3. honest inventory generator ---------- */
const routeFiles = walk(P("app/api"), []).filter(f => /\/route\.ts$/.test(f) && !/\.bak$/.test(f));
function segs(url) { return url.split("/").filter(Boolean); }
function isInternal(s) { return s.some(x => ["admin", "cron", "webhooks", "deploy", "diag"].includes(x)); }
function isAuthOrMe(s) { return s.includes("auth") || s.includes("me"); }
function isPublicV11(s) { return s[0] === "api" && s[1] === "v1.1" && !isInternal(s) && !isAuthOrMe(s); }
function limitNear(src, marker) {
  const i = src.indexOf(marker);
  if (i < 0) return "?";
  const seg = src.slice(i, Math.min(src.length, i + 1200));
  const m = seg.match(/rateLimit\([^,]+,\s*(\d+)/);
  return m ? m[1] : "?";
}
const inv = routeFiles.map(f => {
  const c = nobom(rd(f));
  const url = "/" + f.replace(/^app\//, "").replace(/\/route\.ts$/, "");
  const methods = [...new Set(
    [...c.matchAll(/export\s+(?:async\s+function|const)\s+(GET|POST|PUT|PATCH|DELETE)/g)].map(m => m[1])
  )];
  const flags = [];
  const isDisabled = /status:\s*410|"410"|410\s*,/.test(c) && /disabled|AVATAR_UPLOAD_DISABLED/i.test(c);
  if (isDisabled) flags.push("disabled");
  if (/getSessionUser|getCheckedSessionUser|requireAdmin/.test(c)) flags.push("session");
  if (/authenticateApiKey|verifyKey|X-Api-Key/i.test(c)) flags.push("apikey");
  if (c.includes("guardPublicRead")) flags.push("key-tier");
  if (/verifyWebhook|verifyHmac|SignatureValue|X-Signature|x-gameport-signature/i.test(c)) flags.push("signature");
  if (/CRON_SECRET|WORKER_SHARED_SECRET|GP_DIAG_SECRET|x-cron-secret|x-worker-secret/i.test(c)) flags.push("secret");
  if (c.includes("// gp:anon-rate-limit")) flags.push("anon:" + limitNear(c, "// gp:anon-rate-limit") + "/min");
  if (c.includes("// gp:cred-rate-limit")) flags.push("brute:" + limitNear(c, "// gp:cred-rate-limit") + "/min");
  if (
    /rateLimit\s*\(/.test(c) &&
    !c.includes("// gp:anon-rate-limit") &&
    !c.includes("// gp:cred-rate-limit") &&
    !c.includes("guardPublicRead")
  ) flags.push("rate");
  if (/z\.object|safeParse/.test(c)) flags.push("zod");
  return { url, methods: methods.length ? methods : ["?"], flags: flags.length ? flags : ["public"], file: f };
}).sort((a, b) => a.url.localeCompare(b.url));
const throttledEnough = r => r.flags.some(f => f.startsWith("anon:") || f.startsWith("brute:") || f === "rate" || f === "key-tier");
const publicGetGaps = inv.filter(r =>
  isPublicV11(segs(r.url)) && r.methods.includes("GET") && !r.flags.includes("disabled") && !throttledEnough(r)
);
const authMutationGaps = inv.filter(r => {
  const s = segs(r.url);
  return (
    s[0] === "api" && s[1] === "v1.1" && isAuthOrMe(s) &&
    r.methods.some(m => m !== "GET") &&
    !r.flags.includes("disabled") &&
    !r.flags.includes("session") &&
    !(r.flags.some(f => f.startsWith("brute:")) || r.flags.includes("rate"))
  );
});
const internalGaps = inv.filter(r => {
  const s = segs(r.url);
  return (
    s[0] === "api" && isInternal(s) &&
    !r.flags.includes("disabled") &&
    !r.flags.includes("session") && !r.flags.includes("apikey") &&
    !r.flags.includes("secret") && !r.flags.includes("signature") &&
    !r.flags.includes("rate") && !r.flags.some(f => f.startsWith("brute:"))
  );
});
/* ---------- 4. real import resolution, not substring ---------- */
const liveDirs = ["app", "src", "packages", "workers", "tests"];
const liveFiles = [];
for (const d of liveDirs) walk(P(d), liveFiles);
const importRe = /(?:from|require\s*\()\s*["']([^"']+)["']/g;
const legacyRefs = [];
for (const file of liveFiles) {
  const src = nobom(rd(file));
  importRe.lastIndex = 0;
  let m;
  while ((m = importRe.exec(src)) !== null) {
    const spec = m[1];
    if (!spec.startsWith(".")) continue;
    const resolved = path.normalize(path.join(path.dirname(file), spec)).replace(/\\/g, "/");
    if (resolved.startsWith("lib/") || resolved.startsWith("components/")) {
      legacyRefs.push({ file, resolved });
    }
  }
}
/* ---------- 5. live brand / mojibake residual (report only) ---------- */
const BAD_HEX = /#0D1110|#F59E0B|#10B981|#34D399|#059669|#d8ff5e|#C9F24D|#0E2A1F|#F2F1EA|#16241C|#B45309|#38BDF8|#4CC3FF|#2A312B/gi;
const WHITE = /bg-\[white\]|border-\[white\]|text-\[white\]|(?<![\w\/-])bg-white(?![\/\w])/g;
const MOJI = /(?:[\u00D0\u00D1\u00C2\u00C3][\u0080-\uFFFF]|\u00E2\u20AC|\u00C3\u00A9|\u00C3\u00AB|\u00C3\u201A|\u00C3\u0085|\u00C3\u0082)/g;
const scanDirs = ["app", "src", "packages", "workers", "docs"];
const scanFiles = [];
for (const d of scanDirs) walk(P(d), scanFiles);
const residual = [];
let hexTotal = 0, whiteTotal = 0, mojiTotal = 0;
for (const f of scanFiles) {
  const s = nobom(rd(f));
  const hex = (s.match(BAD_HEX) || []).length;
  const white = (s.match(WHITE) || []).length;
  const moji = (s.match(MOJI) || []).length;
  hexTotal += hex; whiteTotal += white; mojiTotal += moji;
  if (hex || white || moji) residual.push({ f, hex, white, moji });
}
/* ---------- 6. regenerate docs ---------- */
bk("docs/API-V1.1.md");
wr("docs/API-V1.1.md", [
  "# GAMEPORT REST API inventory (generated)",
  "",
  "Generated: " + new Date().toISOString(),
  "",
  "Source of truth. Generated from real files under `app/api/**/route.ts`.",
  "Gap rules are deliberately strict: a route counts as protected only if the signal is present in that route file.",
  "",
  "## Authentication",
  "",
  "Public read endpoints accept an optional server API key:",
  "",
  "```http",
  "Authorization: Bearer gp_live_<hex>",
  "```",
  "",
  "or:",
  "",
  "```http",
  "X-Api-Key: gp_live_<hex>",
  "```",
  "",
  "Limits on guarded public reads:",
  "",
  "- anonymous: 120 requests/min per IP",
  "- valid key: 1000 requests/min per server key",
  "- invalid key: 401 INVALID_API_KEY",
  "",
  "Internal routes (`/api/v1.1/deploy`, cron) require `x-cron-secret` or `Authorization: Bearer <CRON_SECRET>`.",
  "`/api/v1.1/webhooks/robokassa` is protected by the Robokassa MD5 signature protocol (`SignatureValue` + amount check + `timingSafeEqual`).",
  "",
  "## Signals",
  "",
  "- `disabled` = intentional 410 stub, no side effects, not counted as a gap",
  "- `session` = Steam/local session guard",
  "- `apikey` = API key verification signal",
  "- `key-tier` = public read guard with anonymous/keyed limits",
  "- `signature` = provider or HMAC signature verification",
  "- `secret` = shared secret (CRON_SECRET / WORKER_SHARED_SECRET / diag)",
  "- `anon:N/min` = anonymous IP throttle",
  "- `brute:N/min` = credential brute-force throttle",
  "- `rate` = pre-existing custom rate limit in this route",
  "- `zod` = validated body/query",
  "",
  "| Methods | Path | Signals |",
  "|---|---|---|",
  ...inv.map(r => "| " + r.methods.join(", ") + " | `" + r.url + "` | " + r.flags.join(", ") + " |"),
  "",
  "## Remaining gaps",
  "",
  "### Public GET without throttle or key tier",
  ...(publicGetGaps.length ? publicGetGaps.map(r => "- `" + r.url + "`") : ["- none"]),
  "",
  "### Auth/me mutation without session or throttle",
  ...(authMutationGaps.length ? authMutationGaps.map(r => "- `" + r.url + "` (" + r.methods.join(", ") + ")") : ["- none"]),
  "",
  "### Internal routes without session/apikey/secret/signature/rate",
  ...(internalGaps.length ? internalGaps.map(r => "- `" + r.url + "` (" + r.methods.join(", ") + ")") : ["- none"]),
  "",
  "## Parallel topology debt",
  "",
  "Root `lib/` and `components/` are still tracked. Real imports from live code:",
  ...(legacyRefs.length
    ? legacyRefs.map(x => "- `" + x.file + "` -> `" + x.resolved + "`")
    : ["- none"]),
  "",
  "Until these are moved into `src/`, the root directories cannot be purged.",
  ""
].join("\n"));
out.push("regenerated docs/API-V1.1.md with corrected gap rules (rate/ signature/ disabled)");
/* ---------- 7. evidence ---------- */
function head(file, n = 90) {
  if (!exists(file)) { console.log("\n--- HEAD " + file + " ---\nMISSING"); return; }
  const lines = nobom(rd(file)).split(/\r?\n/);
  console.log("\n--- HEAD " + file + " ---");
  for (let i = 0; i < Math.min(n, lines.length); i++) console.log((i + 1) + ": " + lines[i]);
  if (lines.length > n) console.log("... truncated, total_lines=" + lines.length);
}
console.log("=== I10 HONESTY + INTERNAL GATE ===");
console.log("route_files=" + routeFiles.length);
console.log("public_get_gaps=" + publicGetGaps.length);
console.log("auth_mutation_gaps=" + authMutationGaps.length);
console.log("internal_gaps=" + internalGaps.length);
console.log("real_legacy_imports=" + legacyRefs.length);
console.log("");
console.log("--- GAPS (corrected) ---");
for (const r of publicGetGaps) console.log("  public-get  " + r.url);
for (const r of authMutationGaps) console.log("  auth-me     " + r.url + " (" + r.methods.join(", ") + ") flags=" + r.flags.join(","));
for (const r of internalGaps) console.log("  internal    " + r.url + " (" + r.methods.join(", ") + ") flags=" + r.flags.join(","));
if (!publicGetGaps.length && !authMutationGaps.length && !internalGaps.length) console.log("  none");
console.log("");
console.log("--- REAL LEGACY IMPORTS ---");
for (const x of legacyRefs) console.log("  " + x.file + " -> " + x.resolved);
if (!legacyRefs.length) console.log("  none");
console.log("");
console.log("--- LIVE BRAND / MOJIBAKE RESIDUAL (current branch) ---");
console.log("scanned_files=" + scanFiles.length);
console.log("legacy_hex=" + hexTotal + "  white_classes=" + whiteTotal + "  high_risk_moji=" + mojiTotal);
for (const r of residual.sort((a, b) => (b.hex + b.white + b.moji) - (a.hex + a.white + a.moji)).slice(0, 25)) {
  console.log("  " + r.f + " hex=" + r.hex + " white=" + r.white + " moji=" + r.moji);
}
console.log("");
head("app/api/v1.1/me/social/bonus/check/route.ts", 120);
head("app/api/v1.1/me/social/bonus/status/route.ts", 60);
head("app/api/v1.1/deploy/route.ts", 40);
console.log("\n=== APPLIED ===");
out.forEach(x => console.log("  OK  " + x));
if (warn.length) { console.log("\n=== WARNINGS ==="); warn.forEach(x => console.log("  !!  " + x)); }
console.log("");