import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i8c-throttle-close");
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
function walk(dir, files) {
  if (!fs.existsSync(dir)) return files;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!SKIP.has(e.name)) walk(full, files);
    } else if (/\.ts$/.test(e.name)) {
      files.push(path.relative(R, full).replace(/\\/g, "/"));
    }
  }
  return files;
}
const routeFiles = walk(P("app/api"), [])
  .filter(f => /\/route\.ts$/.test(f) && !/\.bak$/.test(f));
const routeKeyOf = f =>
  f.replace(/^app\//, "").replace(/\/route\.ts$/, "").replace(/[^a-zA-Z0-9]+/g, ":");
const MARK_ANON = "// gp:anon-rate-limit";
const MARK_CRED = "// gp:cred-rate-limit";
function esc(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function hasNamedImport(src, name, moduleName) {
  const re = new RegExp(
    "import\\s*\\{[^}]*\\b" + name + "\\b[^}]*\\}\\s*from\\s*[\"']" + esc(moduleName) + "[\"']",
    "s"
  );
  return re.test(src);
}
function injectImport(src, line) {
  if (src.includes(line)) return src;
  const lines = src.split(/\r?\n/);
  let at = 0;
  if (/^['"]use /.test(lines[0] ?? "")) at = 1;
  let last = -1;
  for (let i = at; i < lines.length; i++) {
    if (/^import\s/.test(lines[i])) last = i;
  }
  if (last >= 0) lines.splice(last + 1, 0, line);
  else lines.splice(at, 0, line);
  return lines.join("\n");
}
function ensureDynamic(src) {
  if (/export\s+const\s+dynamic\s*=/.test(src)) return src;
  if (/export\s+const\s+revalidate\s*=/.test(src)) return src;
  return injectImport(src, 'export const dynamic = "force-dynamic";');
}
function handlerRegexes(M) {
  return [
    new RegExp(
      "export\\s+async\\s+function\\s+" + M + "\\s*\\(([^)]*)\\)\\s*(?::\\s*[^{]+?)?\\s*\\{",
      "g"
    ),
    new RegExp(
      "export\\s+const\\s+" + M + "\\s*=\\s*async\\s*\\(([^)]*)\\)\\s*(?::\\s*[^=]+?)?\\s*=>\\s*\\{",
      "g"
    ),
  ];
}
function firstParamName(params) {
  const p = String(params ?? "").trim();
  if (!p) return "";
  const first = p.split(",")[0].trim();
  const name = first.split(":")[0].trim();
  return /^[A-Za-z_$][\w$]*$/.test(name) ? name : "";
}
function guardBlock(key, marker, limit, windowMs, param) {
  const head = param
    ? "    const __h = " + param + ".headers;"
    : "    const __h = await headers();";
  return "\n  " + marker + "\n" +
    head + "\n" +
    '    const __ip = __h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? (__h.get("x-real-ip") ?? "unknown");\n' +
    '    if (!(await rateLimit("' + key + ':" + sha256(__ip), ' + limit + ", " + windowMs + "))) {\n" +
    '      return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: ' + windowMs + " }, { status: 429 });\n" +
    "    }\n";
}
function processFile(f, methods, marker, limit, windowMs) {
  const orig = nobom(rd(f));
  if (orig.includes(marker)) {
    return { f, action: "already-marked" };
  }
  if (/export\s+const\s+dynamic\s*=\s*"force-static"/.test(orig)) {
    return { f, action: "skipped-static" };
  }
  let s = orig;
  let sawHandler = false;
  let injected = false;
  let needsHeaders = false;
  for (const M of methods) {
    for (const re of handlerRegexes(M)) {
      re.lastIndex = 0;
      if (re.test(s)) sawHandler = true;
      re.lastIndex = 0;
      const before = s;
      s = s.replace(re, (m, params, offset, whole) => {
        const bodyStart = offset + m.length;
        const nextExport = whole.indexOf("\nexport ", bodyStart);
        const end = nextExport > 0
          ? nextExport
          : Math.min(whole.length, bodyStart + 3000);
        const segment = whole.slice(bodyStart, end);
        if (/rateLimit\s*\(/.test(segment)) {
          return m;
        }
        const param = firstParamName(params);
        if (!param) needsHeaders = true;
        injected = true;
        return m + guardBlock("api:" + routeKeyOf(f), marker, limit, windowMs, param);
      });
      if (s !== before) injected = true;
    }
  }
  if (!sawHandler) return { f, action: "no-handler" };
  if (!injected) return { f, action: "handler-already-protected" };
  bk(f);
  if (!hasNamedImport(s, "rateLimit", "@/lib/security/rate-limit")) {
    s = injectImport(s, 'import { rateLimit } from "@/lib/security/rate-limit";');
  }
  if (!hasNamedImport(s, "sha256", "@/lib/security/rate-limit")) {
    s = injectImport(s, 'import { sha256 } from "@/lib/security/rate-limit";');
  }
  if (!hasNamedImport(s, "NextResponse", "next/server")) {
    s = injectImport(s, 'import { NextResponse } from "next/server";');
  }
  if (needsHeaders && !hasNamedImport(s, "headers", "next/headers")) {
    s = injectImport(s, 'import { headers } from "next/headers";');
  }
  s = ensureDynamic(s);
  wr(f, s);
  return { f, action: "throttled", limit, windowMs, viaHeaders: needsHeaders };
}
const PUB = /(\/admin\/|\/auth\/|\/me\/|\/cron\/|\/webhooks\/|\/deploy\/|\/diag\/)/;
const publicTargets = routeFiles.filter(f =>
  /^app\/api\/v1\.1\//.test(f) && !PUB.test(f)
);
const credTargets = [
  "app/api/v1.1/auth/login/route.ts",
  "app/api/v1.1/auth/register/route.ts",
  "app/api/v1.1/me/password/route.ts",
].filter(exists);
const results = [];
for (const f of publicTargets) {
  results.push(processFile(f, ["GET"], MARK_ANON, 120, 60000));
}
for (const f of credTargets) {
  results.push(processFile(f, ["POST"], MARK_CRED, 10, 60000));
}
const throttled = results.filter(r => r.action === "throttled");
const viaHeaders = throttled.filter(r => r.viaHeaders);
const others = results.filter(r => r.action !== "throttled");
function limitAfter(src, marker) {
  const i = src.indexOf(marker);
  if (i < 0) return "?";
  const seg = src.slice(i, Math.min(src.length, i + 900));
  const m = seg.match(/rateLimit\([^,]+,\s*(\d+)/);
  return m ? m[1] : "?";
}
const unprotected = [];
for (const f of routeFiles) {
  if (!/^app\/api\/v1\.1\//.test(f)) continue;
  if (PUB.test(f)) continue;
  const s = nobom(rd(f));
  const hasGet = /export\s+(?:async\s+function|const)\s+GET/.test(s);
  const protectedGet = /rateLimit\s*\(/.test(s) || s.includes(MARK_ANON);
  if (hasGet && !protectedGet) unprotected.push(f);
}
const credUnprotected = credTargets.filter(f => {
  const s = nobom(rd(f));
  const hasPost = /export\s+(?:async\s+function|const)\s+POST/.test(s);
  const protectedPost = /rateLimit\s*\(/.test(s) || s.includes(MARK_CRED);
  return hasPost && !protectedPost;
});
console.log("=== I8C THROTTLE CLOSE ===");
console.log("route_files=" + routeFiles.length);
console.log("public_targets=" + publicTargets.length);
console.log("credential_targets=" + credTargets.length);
console.log("throttled_now=" + throttled.length);
console.log("  of_which_via_headers=" + viaHeaders.length);
console.log("unprotected_public_get=" + unprotected.length);
console.log("unprotected_credential_post=" + credUnprotected.length);
console.log("");
if (throttled.length) {
  console.log("--- THROTTLED ---");
  for (const r of throttled) {
    console.log("  " + (r.viaHeaders ? "[headers] " : "[param]   ") + r.f + "  " + r.limit + "/min");
  }
  console.log("");
}
if (others.length) {
  console.log("--- OTHERS ---");
  for (const r of others) {
    console.log("  " + r.action.padEnd(28) + r.f);
  }
  console.log("");
}
if (unprotected.length) {
  console.log("--- STILL UNPROTECTED PUBLIC GET ---");
  for (const f of unprotected) console.log("  " + f);
  console.log("");
}
if (credUnprotected.length) {
  console.log("--- STILL UNPROTECTED CREDENTIAL POST ---");
  for (const f of credUnprotected) console.log("  " + f);
  console.log("");
}
if (exists("docs/API-V1.1.md")) bk("docs/API-V1.1.md");
const inv = routeFiles.map(f => {
  const c = nobom(rd(f));
  const url = "/" + f.replace(/^app\//, "").replace(/\/route\.ts$/, "");
  const methods = [
    ...new Set([
      ...c.matchAll(/export\s+(?:async\s+function|const)\s+(GET|POST|PUT|PATCH|DELETE)/g)
        .map(m => m[1]),
    ]),
  ];
  const flags = [];
  if (/getSessionUser|getCheckedSessionUser/.test(c)) flags.push("session");
  if (/verifyKey|serverApiKeys|X-Api-Key/i.test(c)) flags.push("apikey");
  if (/hmac|signature|X-Signature/i.test(c)) flags.push("hmac");
  if (c.includes(MARK_ANON)) {
    flags.push("anon:" + limitAfter(c, MARK_ANON) + "/min");
  }
  if (c.includes(MARK_CRED)) {
    flags.push("brute:" + limitAfter(c, MARK_CRED) + "/min");
  }
  if (/rateLimit\s*\(/.test(c) && !c.includes(MARK_ANON) && !c.includes(MARK_CRED)) {
    flags.push("rate");
  }
  if (/z\.object|safeParse/.test(c)) flags.push("zod");
  return {
    url,
    methods: methods.length ? methods : ["?"],
    flags: flags.length ? flags : ["public"],
  };
}).sort((a, b) => a.url.localeCompare(b.url));
const isPublicV11 = url =>
  /^\/api\/v1\.1\//.test(url) && !/\/(admin|auth|me|cron|webhooks|deploy|diag)\//.test(url);
const gaps = inv.filter(r =>
  isPublicV11(r.url) &&
  r.methods.includes("GET") &&
  !r.flags.some(x => x.startsWith("anon:") || x === "rate")
);
const credGaps = inv.filter(r =>
  /^\/api\/v1\.1\/(auth|me)\//.test(r.url) &&
  r.methods.some(m => m !== "GET") &&
  !r.flags.some(x => x.startsWith("brute:") || x === "rate")
);
wr("docs/API-V1.1.md", [
  "# GAMEPORT REST API inventory (generated)",
  "",
  "Generated: " + new Date().toISOString(),
  "",
  "Source of truth. Generated from real files under `app/api/**/route.ts`.",
  "",
  "Signals:",
  "- `session` = Steam/local session guard",
  "- `apikey` = X-Api-Key verification signal",
  "- `hmac` = signature verification signal",
  "- `anon:N/min` = anonymous IP throttle",
  "- `brute:N/min` = credential brute-force throttle",
  "- `rate` = existing custom rate limit",
  "- `zod` = validated body/query",
  "",
  "| Methods | Path | Signals |",
  "|---|---|---|",
  ...inv.map(r => "| " + r.methods.join(", ") + " | `" + r.url + "` | " + r.flags.join(", ") + " |"),
  "",
  "## Remaining gaps",
  "",
  "### Public GET without anonymous throttle",
  ...(gaps.length ? gaps.map(r => "- `" + r.url + "`") : ["- none"]),
  "",
  "### Credential routes without brute-force throttle",
  ...(credGaps.length ? credGaps.map(r => "- `" + r.url + "` (" + r.methods.join(", ") + ")") : ["- none"]),
  "",
  "### Mutation endpoints without session/apikey signal",
  ...inv
    .filter(r => r.methods.some(m => m !== "GET") && !r.flags.includes("session") && !r.flags.includes("apikey"))
    .map(r => "- `" + r.url + "`"),
  ""
].join("\n"));
console.log("docs/API-V1.1.md regenerated=true");