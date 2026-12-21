import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i9-api-truth-fix");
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
const FORMAT = `export const API_KEY_PREFIX = "gp_live_";
export const API_KEY_RE = /^gp_live_[a-f0-9]+$/i;
export function extractApiKey(
  authorization: string | null | undefined,
  apiKeyHeader?: string | null | undefined
): string | null {
  const direct = typeof apiKeyHeader === "string" ? apiKeyHeader.trim() : "";
  if (API_KEY_RE.test(direct)) return direct;
  const auth = typeof authorization === "string" ? authorization.trim() : "";
  if (!auth) return null;
  const candidate = auth.startsWith("Bearer ") ? auth.slice(7).trim() : auth;
  if (API_KEY_RE.test(candidate)) return candidate;
  return null;
}
`;
wr("src/lib/api-key-format.ts", FORMAT);
out.push("created src/lib/api-key-format.ts (pure, DB-free key parser)");
const APIKEYS = `import { randomBytes, createHash } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { serverApiKeys } from "../../packages/db/src/schema";
import { extractApiKey } from "./api-key-format";
export function generateApiKey(): { plaintext: string; hash: string; prefix: string } {
  const raw = randomBytes(32).toString("hex");
  const plaintext = "gp_live_" + raw;
  const hash = createHash("sha256").update(plaintext).digest("hex");
  const prefix = "gp_live_" + raw.slice(0, 8);
  return { plaintext, hash, prefix };
}
export function hashApiKey(plaintext: string): string {
  return createHash("sha256").update(plaintext).digest("hex");
}
export async function createKey(serverId: string, userId: string, label = "default") {
  const { plaintext, hash, prefix } = generateApiKey();
  await db.insert(serverApiKeys).values({ serverId, userId, keyHash: hash, prefix, label });
  return { plaintext, prefix };
}
export async function authenticateApiKey(
  authorization: string | null | undefined,
  apiKeyHeader?: string | null | undefined
): Promise<{ serverId: string; userId: string; prefix: string } | null> {
  const plaintext = extractApiKey(authorization, apiKeyHeader);
  if (!plaintext) return null;
  const hash = hashApiKey(plaintext);
  const row = await db
    .select()
    .from(serverApiKeys)
    .where(
      and(
        eq(serverApiKeys.keyHash, hash),
        eq(serverApiKeys.isActive, true),
        isNull(serverApiKeys.revokedAt)
      )
    )
    .limit(1);
  const r = row[0];
  return r ? { serverId: r.serverId, userId: r.userId, prefix: r.prefix } : null;
}
export async function verifyKey(
  header: string | null
): Promise<{ serverId: string; userId: string } | null> {
  const r = await authenticateApiKey(header, null);
  return r ? { serverId: r.serverId, userId: r.userId } : null;
}
export async function listKeys(userId: string, serverId?: string) {
  const conditions = [eq(serverApiKeys.userId, userId)];
  if (serverId) conditions.push(eq(serverApiKeys.serverId, serverId));
  return db
    .select({
      id: serverApiKeys.id,
      prefix: serverApiKeys.prefix,
      label: serverApiKeys.label,
      createdAt: serverApiKeys.createdAt,
      serverId: serverApiKeys.serverId,
    })
    .from(serverApiKeys)
    .where(and(...conditions));
}
export async function revokeKey(id: string, userId: string) {
  await db
    .update(serverApiKeys)
    .set({ isActive: false, revokedAt: new Date() })
    .where(and(eq(serverApiKeys.id, id), eq(serverApiKeys.userId, userId)));
}
`;
bk("src/lib/apikeys.ts");
wr("src/lib/apikeys.ts", APIKEYS);
out.push("rewrote src/lib/apikeys.ts: Bearer + X-Api-Key, authenticateApiKey, server-scoped listKeys");
const HMAC = `import { createHmac, timingSafeEqual } from "node:crypto";
export function signHmac(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}
export function verifyHmac(payload: string, signature: string, secret: string): boolean {
  const expected = signHmac(payload, secret);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
export function buildSignedPayload(
  parts: Record<string, unknown>,
  timestamp: number = Math.floor(Date.now() / 1000)
): string {
  return JSON.stringify({ ...parts, timestamp });
}
`;
bk("src/lib/security/hmac.ts");
wr("src/lib/security/hmac.ts", HMAC);
out.push("created canonical src/lib/security/hmac.ts (WEBHOOK_HMAC_SECRET now has a real implementation)");
const GUARD = `import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { authenticateApiKey } from "@/lib/apikeys";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
export type PublicGuardOk = {
  ok: true;
  authenticated: boolean;
  serverId: string | null;
};
export type PublicGuardFail = {
  ok: false;
  response: NextResponse;
};
export type PublicGuardResult = PublicGuardOk | PublicGuardFail;
export async function guardPublicRead(
  route: string,
  options?: { anon?: number; auth?: number; windowMs?: number }
): Promise<PublicGuardResult> {
  const h = await headers();
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    (h.get("x-real-ip") ?? "unknown");
  const authHeader = h.get("authorization");
  const apiKeyHeader = h.get("x-api-key");
  let key: { serverId: string; userId: string; prefix: string } | null = null;
  if (authHeader || apiKeyHeader) {
    key = await authenticateApiKey(authHeader, apiKeyHeader);
    if (!key) {
      return {
        ok: false,
        response: NextResponse.json({ error: "INVALID_API_KEY" }, { status: 401 }),
      };
    }
  }
  const windowMs = options?.windowMs ?? 60000;
  const limit = key ? (options?.auth ?? 1000) : (options?.anon ?? 120);
  const bucket = key ? "key:" + key.serverId : "ip:" + sha256(ip);
  if (!(await rateLimit("api:" + route + ":" + bucket, limit, windowMs))) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "RATE_LIMITED", retryAfterMs: windowMs, limit },
        { status: 429 }
      ),
    };
  }
  return {
    ok: true,
    authenticated: !!key,
    serverId: key ? key.serverId : null,
  };
}
`;
bk("src/lib/api-guard.ts");
wr("src/lib/api-guard.ts", GUARD);
out.push("created src/lib/api-guard.ts: anon 120/min, keyed 1000/min, invalid key = 401");
function replaceAnonBlockWithGuard(src, routeKey) {
  const marker = "// gp:anon-rate-limit";
  if (src.includes("// gp:public-read-guard")) {
    return { src, changed: false, reason: "already-guarded" };
  }
  const mi = src.indexOf(marker);
  if (mi < 0) {
    return { src, changed: false, reason: "marker-not-found" };
  }
  const lineStart = src.lastIndexOf("\n", mi) + 1;
  const ifStart = src.indexOf("if (", mi);
  if (ifStart < 0) {
    return { src, changed: false, reason: "if-not-found" };
  }
  const braceStart = src.indexOf("{", ifStart);
  if (braceStart < 0) {
    return { src, changed: false, reason: "brace-not-found" };
  }
  let depth = 0;
  let inString = false;
  let stringChar = "";
  let escape = false;
  let end = -1;
  for (let i = braceStart; i < src.length; i++) {
    const ch = src[i];
    if (inString) {
      if (escape) {
        escape = false;
        continue;
      }
      if (ch === "\\") {
        escape = true;
        continue;
      }
      if (ch === stringChar) {
        inString = false;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      inString = true;
      stringChar = ch;
      continue;
    }
    if (ch === "{") {
      depth++;
      continue;
    }
    if (ch === "}") {
      depth--;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }
  if (end < 0) {
    return { src, changed: false, reason: "unbalanced-braces" };
  }
  let after = end;
  if (src[after] === "\r") after++;
  if (src[after] === "\n") after++;
  const indentMatch = src.slice(lineStart, mi).match(/^[ \t]*/);
  const pad = indentMatch ? indentMatch[0] : "  ";
  const replacement =
    pad + "// gp:public-read-guard\n" +
    pad + "const __guard = await guardPublicRead(\"" + routeKey + "\");\n" +
    pad + "if (!__guard.ok) return __guard.response;\n";
  return {
    src: src.slice(0, lineStart) + replacement + src.slice(after),
    changed: true,
  };
}
const PUBLIC_TARGETS = [
  ["app/api/v1.1/health/route.ts", "v1.1:health"],
  ["app/api/v1.1/games/route.ts", "v1.1:games"],
  ["app/api/v1.1/server/catalog/route.ts", "v1.1:server:catalog"],
  ["app/api/v1.1/shop/[serverId]/products/route.ts", "v1.1:shop:server-products"],
];
let guarded = 0;
for (const [file, routeKey] of PUBLIC_TARGETS) {
  if (!exists(file)) {
    warn.push("missing public target " + file);
    continue;
  }
  const orig = nobom(rd(file));
  if (orig.includes("guardPublicRead")) {
    out.push(file + "  (already guarded)");
    guarded++;
    continue;
  }
  const res = replaceAnonBlockWithGuard(orig, routeKey);
  if (!res.changed) {
    warn.push(file + " :: " + (res.reason || "not changed"));
    continue;
  }
  bk(file);
  let s = injectImport(res.src, 'import { guardPublicRead } from "@/lib/api-guard";');
  wr(file, s);
  guarded++;
  out.push(file + "  (public read guard: anon 120/min, keyed 1000/min)");
}
const TEST_FORMAT = `import { describe, it, expect } from "vitest";
import { extractApiKey } from "../../../src/lib/api-key-format";
describe("api key format", () => {
  it("accepts Bearer", () => {
    expect(extractApiKey("Bearer gp_live_0123456789abcdef", null)).toBe(
      "gp_live_0123456789abcdef"
    );
  });
  it("accepts X-Api-Key", () => {
    expect(extractApiKey(null, "gp_live_fedcba9876543210")).toBe(
      "gp_live_fedcba9876543210"
    );
  });
  it("accepts raw Authorization value", () => {
    expect(extractApiKey("gp_live_aaaaaaaaaaaaaaaa", null)).toBe(
      "gp_live_aaaaaaaaaaaaaaaa"
    );
  });
  it("rejects non-keys", () => {
    expect(extractApiKey("Bearer not-a-key", null)).toBeNull();
    expect(extractApiKey(null, "gp_test_123")).toBeNull();
    expect(extractApiKey("", "")).toBeNull();
  });
});
`;
wr("tests/unit/security/api-key-format.test.ts", TEST_FORMAT);
out.push("created tests/unit/security/api-key-format.test.ts");
const TEST_HMAC = `import { describe, it, expect } from "vitest";
import { signHmac, verifyHmac, buildSignedPayload } from "../../../src/lib/security/hmac";
describe("hmac", () => {
  it("round-trips a signed payload", () => {
    const secret = "unit-secret";
    const payload = buildSignedPayload({ paymentId: "p1", amount: 19900 });
    const sig = signHmac(payload, secret);
    expect(verifyHmac(payload, sig, secret)).toBe(true);
  });
  it("rejects tampered payload", () => {
    const secret = "unit-secret";
    const payload = buildSignedPayload({ paymentId: "p1", amount: 19900 });
    const sig = signHmac(payload, secret);
    expect(verifyHmac(payload + "x", sig, secret)).toBe(false);
  });
  it("rejects wrong secret", () => {
    const payload = buildSignedPayload({ a: 1 });
    const sig = signHmac(payload, "left");
    expect(verifyHmac(payload, sig, "right")).toBe(false);
  });
  it("rejects malformed signature length", () => {
    expect(verifyHmac("x", "short", "secret")).toBe(false);
  });
});
`;
wr("tests/unit/security/hmac.test.ts", TEST_HMAC);
out.push("created tests/unit/security/hmac.test.ts");
const routeFiles = walk(P("app/api"), []).filter(f => /\/route\.ts$/.test(f) && !/\.bak$/.test(f));
function segs(url) {
  return url.split("/").filter(Boolean);
}
function isInternalSegment(s) {
  return s.some(x => ["admin", "cron", "webhooks", "deploy", "diag"].includes(x));
}
function isAuthOrMeSegment(s) {
  return s.includes("auth") || s.includes("me");
}
function isPublicV11(s) {
  return s[0] === "api" && s[1] === "v1.1" && !isInternalSegment(s) && !isAuthOrMeSegment(s);
}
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
  const methods = [
    ...new Set(
      [...c.matchAll(/export\s+(?:async\s+function|const)\s+(GET|POST|PUT|PATCH|DELETE)/g)]
        .map(m => m[1])
    ),
  ];
  const flags = [];
  if (/getSessionUser|getCheckedSessionUser|requireAdmin/.test(c)) flags.push("session");
  if (/authenticateApiKey|verifyKey|X-Api-Key/i.test(c)) flags.push("apikey");
  if (c.includes("guardPublicRead")) flags.push("key-tier");
  if (/CRON_SECRET|WORKER_SHARED_SECRET|GP_DIAG_SECRET|verifyHmac|signHmac|x-gameport-signature|x-webhook-signature|x-worker-secret/i.test(c)) {
    flags.push("secret");
  }
  if (/hmac|signature|X-Signature/i.test(c) && !flags.includes("secret")) flags.push("hmac");
  if (c.includes("// gp:anon-rate-limit")) {
    flags.push("anon:" + limitNear(c, "// gp:anon-rate-limit") + "/min");
  }
  if (c.includes("// gp:cred-rate-limit")) {
    flags.push("brute:" + limitNear(c, "// gp:cred-rate-limit") + "/min");
  }
  if (
    /rateLimit\s*\(/.test(c) &&
    !c.includes("// gp:anon-rate-limit") &&
    !c.includes("// gp:cred-rate-limit") &&
    !c.includes("guardPublicRead")
  ) {
    flags.push("rate");
  }
  if (/z\.object|safeParse/.test(c)) flags.push("zod");
  return {
    url,
    methods: methods.length ? methods : ["?"],
    flags: flags.length ? flags : ["public"],
  };
}).sort((a, b) => a.url.localeCompare(b.url));
const publicGetGaps = inv.filter(r => {
  const s = segs(r.url);
  return (
    isPublicV11(s) &&
    r.methods.includes("GET") &&
    !r.flags.includes("key-tier") &&
    !r.flags.some(f => f.startsWith("anon:") || f === "rate")
  );
});
const authMutationGaps = inv.filter(r => {
  const s = segs(r.url);
  return (
    s[0] === "api" &&
    s[1] === "v1.1" &&
    isAuthOrMeSegment(s) &&
    r.methods.some(m => m !== "GET") &&
    !r.flags.includes("session") &&
    !r.flags.some(f => f.startsWith("brute:"))
  );
});
const internalGaps = inv.filter(r => {
  const s = segs(r.url);
  return (
    s[0] === "api" &&
    isInternalSegment(s) &&
    !r.flags.includes("session") &&
    !r.flags.includes("apikey") &&
    !r.flags.includes("secret") &&
    !r.flags.includes("hmac") &&
    !r.flags.includes("rate") &&
    !r.flags.some(f => f.startsWith("brute:"))
  );
});
const md = [
  "# GAMEPORT REST API inventory (generated)",
  "",
  "Generated: " + new Date().toISOString(),
  "",
  "Source of truth. Generated from real files under `app/api/**/route.ts`.",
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
  "## Signals",
  "",
  "- `session` = Steam/local session guard",
  "- `apikey` = API key verification signal",
  "- `key-tier` = public read guard with anonymous/keyed limits",
  "- `secret` = shared secret / HMAC / worker secret signal",
  "- `hmac` = signature-related code signal",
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
  "### Public GET without throttle or key tier",
  ...(publicGetGaps.length ? publicGetGaps.map(r => "- `" + r.url + "`") : ["- none"]),
  "",
  "### Auth/me mutation without session or brute-force throttle",
  ...(authMutationGaps.length ? authMutationGaps.map(r => "- `" + r.url + "` (" + r.methods.join(", ") + ")") : ["- none"]),
  "",
  "### Internal routes without session/apikey/secret/hmac/rate signal",
  ...(internalGaps.length ? internalGaps.map(r => "- `" + r.url + "` (" + r.methods.join(", ") + ")") : ["- none"]),
  "",
  "## Known dead parallel topology",
  "",
  "Root `lib/` and `components/` are still tracked. Two live imports remain:",
  "",
  "- `app/blog/[slug]/page.tsx` -> `components/gameport/SanitizedHtml`",
  "- `tests/unit/db/dedupe.test.ts` -> `lib/db/dedupe`",
  "",
  "They must be moved to `src/` before the root directories can be purged.",
  ""
].join("\n");
bk("docs/API-V1.1.md");
wr("docs/API-V1.1.md", md);
out.push("regenerated docs/API-V1.1.md with segment-aware gap analysis");
function head(file, n = 120) {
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
console.log("=== I9 API TRUTH FIX ===");
console.log("route_files=" + routeFiles.length);
console.log("public_targets=" + PUBLIC_TARGETS.length);
console.log("guarded=" + guarded);
console.log("public_get_gaps=" + publicGetGaps.length);
console.log("auth_mutation_gaps=" + authMutationGaps.length);
console.log("internal_gaps=" + internalGaps.length);
console.log("");
console.log("--- GUARDED PUBLIC READS ---");
for (const [f] of PUBLIC_TARGETS) {
  console.log("  " + (exists(f) ? (nobom(rd(f)).includes("guardPublicRead") ? "OK   " : "MISS ") + f : "GONE " + f));
}
console.log("");
console.log("--- GAPS ---");
for (const r of publicGetGaps) console.log("  public-get  " + r.url);
for (const r of authMutationGaps) console.log("  auth-me     " + r.url + " (" + r.methods.join(", ") + ")");
for (const r of internalGaps) console.log("  internal    " + r.url + " (" + r.methods.join(", ") + ")");
console.log("");
const evidenceDirs = ["app", "src", "packages", "workers", "tests", "scripts", "e2e", "lib", "components"];
const allFiles = [];
for (const d of evidenceDirs) walk(P(d), allFiles);
console.log("--- ROOT LEGACY LIVE REFERENCES ---");
for (const f of allFiles) {
  const s = nobom(rd(f));
  if (s.includes("components/gameport/SanitizedHtml")) console.log("  SanitizedHtml: " + f);
  if (s.includes("lib/db/dedupe")) console.log("  dedupe:       " + f);
}
console.log("");
for (const f of [
  "app/api/v1.1/deploy/route.ts",
  "app/api/v1.1/referrals/me/route.ts",
  "app/api/v1.1/me/avatar/route.ts",
  "app/api/v1.1/server/status/route.ts",
  "app/api/v1.1/search/route.ts",
  "app/api/v1.1/server/badge/route.ts",
  "src/lib/payments/robokassa.ts",
]) {
  head(f, 120);
}
console.log("\n=== APPLIED ===");
out.forEach(x => console.log("  OK  " + x));
if (warn.length) {
  console.log("\n=== WARNINGS ===");
  warn.forEach(x => console.log("  !!  " + x));
}
console.log("");