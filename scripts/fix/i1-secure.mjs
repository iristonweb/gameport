import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i1-secure");
fs.mkdirSync(BK, { recursive: true });
const nobom = s => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
const P = p => path.join(R, p);
const rd = p => fs.readFileSync(P(p), "utf8");
const wr = (p, s) => { fs.mkdirSync(path.dirname(P(p)), { recursive: true }); fs.writeFileSync(P(p), s, "utf8"); };
function bk(p){ if(!fs.existsSync(P(p)))return; const d=path.join(BK,p.replace(/[\\/:*?"<>|[\]]/g,"_")); fs.mkdirSync(path.dirname(d),{recursive:true}); fs.copyFileSync(P(p),d); }
const out=[], warn=[];
const CLAIMS = `import { eq, and, desc } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { db } from "../../packages/db/src/client";
import { serverClaims, users, servers, games } from "../../packages/db/src/schema";
import { probeA2s } from "./diag/a2s-probe";
const GD: Record<string, string> = {
  rust: "rust", dayz: "dayz", cs2: "csgo", csgo: "csgo", css: "css", cs16: "cs16",
  "7dtd": "7d2d", ark: "arkse", "project-zomboid": "projectzomboid", unturned: "unturned",
  valheim: "valheim", gmod: "garrysmod", tf2: "tf2", l4d2: "l4d2", squad: "squad",
  arma3: "arma3", insurgency: "insurgency", mordhau: "mordhau", nmrih: "nmrih",
  svencoop: "svencoop", zps: "zps", kf2: "killingfloor2", barotrauma: "barotrauma",
  spaceengineers: "spaceengineers", dst: "dontstarvetogether", starbound: "starbound",
  terraria: "terraria", factorio: "factorio", scum: "scum", conan: "conanexiles",
  hll: "hellletloose", rs2: "risingstorm2", ro2: "redorchestra2", blackmesa: "blackmesa",
};
export async function getPendingClaim(serverId: string, userId: string) {
  const rows = await db.select().from(serverClaims)
    .where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.userId, userId), eq(serverClaims.status, "pending")))
    .limit(1);
  return rows[0] ?? null;
}
export async function createClaim(serverId: string, userId: string): Promise<{ challenge: string; claimId: string }> {
  const existing = await getPendingClaim(serverId, userId);
  if (existing) return { challenge: existing.challengeToken, claimId: existing.id };
  const challenge = "GP-" + randomBytes(8).toString("hex").toUpperCase();
  try {
    const [row] = await db.insert(serverClaims)
      .values({ serverId, userId, challengeToken: challenge, status: "pending" })
      .returning();
    return { challenge, claimId: row.id };
  } catch {
    const again = await getPendingClaim(serverId, userId);
    if (again) return { challenge: again.challengeToken, claimId: again.id };
    throw new Error("CLAIM_CREATE_FAILED");
  }
}
export async function isOwnerOfServer(userId: string, serverId: string): Promise<boolean> {
  const rows = await db.select({ id: serverClaims.id }).from(serverClaims)
    .where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.userId, userId), eq(serverClaims.status, "verified")))
    .limit(1);
  return rows.length > 0;
}
/**
 * Real ownership proof: the challenge token must be present in the live
 * A2S hostname of the server. Never grants ownership without a probe hit.
 */
export async function verifyChallenge(serverId: string, userId: string): Promise<boolean> {
  const [verified] = await db.select({ id: serverClaims.id }).from(serverClaims)
    .where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.userId, userId), eq(serverClaims.status, "verified")))
    .limit(1);
  if (verified) return true;
  const pending = await getPendingClaim(serverId, userId);
  if (!pending) return false;
  const [row] = await db.select({ s: servers, g: games }).from(servers)
    .leftJoin(games, eq(servers.gameId, games.id))
    .where(eq(servers.id, serverId))
    .limit(1);
  if (!row) return false;
  const type = GD[String(row.g?.slug ?? "")];
  if (!type) return false;
  const probe = await probeA2s({
    type,
    host: String(row.s.address),
    port: Number(row.s.queryPort ?? row.s.port),
    label: row.s.address + ":" + String(row.s.queryPort ?? row.s.port),
  }, 4000);
  if (!probe.ok || !probe.name) return false;
  if (!String(probe.name).toUpperCase().includes(pending.challengeToken.toUpperCase())) return false;
  await db.update(serverClaims).set({ status: "verified", verifiedAt: new Date() }).where(eq(serverClaims.id, pending.id));
  await db.update(users).set({ role: "owner" }).where(and(eq(users.id, userId), eq(users.role, "user")));
  return true;
}
export async function listClaimsByUser(userId: string) {
  return db.select().from(serverClaims).where(eq(serverClaims.userId, userId)).orderBy(desc(serverClaims.createdAt));
}
`;
bk("src/lib/claims.ts"); wr("src/lib/claims.ts", CLAIMS);
out.push("claims.ts: real A2S hostname proof, idempotent createClaim");
function patch(file, pairs) {
  if (!fs.existsSync(P(file))) { warn.push("missing " + file); return; }
  bk(file);
  let s = nobom(rd(file)), n = 0;
  for (const [a, b] of pairs) {
    if (!s.includes(a)) { warn.push(file + " :: not found :: " + String(a).slice(0, 60)); continue; }
    n += s.split(a).length - 1; s = s.split(a).join(b);
  }
  wr(file, s); out.push(file + "  (" + n + ")");
}
patch("app/api/v1.1/shop/credits/products/route.ts", [
  ['const isAdmin = me?.role === "admin" || me?.role === "owner";', 'const isAdmin = me?.role === "admin";'],
]);
patch("app/api/v1.1/server/media/route.ts", [
  ['if (me?.role === "admin" || me?.role === "owner") allowed = true;', 'if (me?.role === "admin") allowed = true;'],
]);
const RK = "src/lib/payments/robokassa.ts";
bk(RK);
let rk = nobom(rd(RK));
rk = rk.replace('import { createHash } from "node:crypto";', 'import { createHash, randomUUID, timingSafeEqual } from "node:crypto";');
rk = rk.replace('import { eq } from "drizzle-orm";', 'import { and, eq } from "drizzle-orm";');
rk = rk.replace('const externalId = "gp" + Date.now() + Math.floor(Math.random() * 1000);', 'const externalId = "gp" + randomUUID().replace(/-/g, "");');
rk = rk.replace('if (sig !== expect) return { ok: false, error: "bad_signature" };',
  'const sa = Buffer.from(sig, "utf8"); const sb = Buffer.from(expect, "utf8");\n    if (sa.length !== sb.length || !timingSafeEqual(sa, sb)) return { ok: false, error: "bad_signature" };');
rk = rk.replace('if (outSum !== rub(pay.amount)) return { ok: false, error: "amount_mismatch" };',
  'if (!Number.isFinite(Number(outSum)) || Math.abs(Number(outSum) - pay.amount / 100) > 0.01) return { ok: false, error: "amount_mismatch" };');
const before = rk;
rk = rk.replace(/if \(pay\.status === "pending"\)[\s\S]*?return \{ ok: true, paymentId: pay\.id \};/,
`const [claimed] = await db.update(payments)
      .set({ status: "paid", paidAt: new Date(), rawPayload: { ...(pay.rawPayload as object ?? {}), webhook: Object.fromEntries(b) } })
      .where(and(eq(payments.id, pay.id), eq(payments.status, "pending")))
      .returning({ id: payments.id });
    if (!claimed) return { ok: true };
    return { ok: true, paymentId: pay.id };`);
if (rk === before) warn.push("robokassa: atomic claim block not matched");
wr(RK, rk); out.push("robokassa.ts: crypto externalId, timing-safe sig, numeric amount, atomic single-delivery claim");
patch("src/lib/boosts.ts", [
  ["  await db\n    .update(servers)\n    .set({ isVip: false })\n    .where(sql`${servers.id} NOT IN (SELECT DISTINCT ${serverBoosts.serverId} FROM ${serverBoosts} WHERE ${serverBoosts.status} = 'active' AND ${serverBoosts.endsAt} > ${now})`);\n", ""],
]);
patch("src/lib/shop-engine.ts", [
  ["void deliverOrder(order.id, userId, String(user.steamId ?? \"\"), product, totalCredits).catch(() => {});",
   "await deliverOrder(order.id, userId, String(user.steamId ?? \"\"), product, totalCredits).catch(() => {});"],
]);
const DIS = "app/api/v1.1/pro/subscribe/route.ts.disabled";
const EN = "app/api/v1.1/pro/subscribe/route.ts";
if (fs.existsSync(P(DIS)) && !fs.existsSync(P(EN))) {
  bk(DIS); fs.renameSync(P(DIS), P(EN)); out.push("pro/subscribe re-enabled (webhook already handles serverId=null)");
} else { warn.push("pro/subscribe: skip (already enabled or missing)"); }
const RETRY = `import { NextRequest, NextResponse } from "next/server";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import crypto from "node:crypto";
import { db } from "../../../../packages/db/src/client";
import { payments } from "../../../../packages/db/src/schema";
import { deliverPayment } from "@/lib/delivery";
import { applyPremiumFromPayment } from "@/lib/premium";
import { notify } from "@/lib/notify";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 55;
function authorized(req: NextRequest): boolean {
  const secret = (process.env.CRON_SECRET ?? "").trim();
  if (secret.length < 16) return false;
  const auth = req.headers.get("authorization") ?? "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const provided = bearer || (req.headers.get("x-cron-secret") ?? "").trim();
  if (!provided) return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(secret, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  const stale = new Date(Date.now() - 3 * 60 * 1000);
  const floor = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const rows = await db.select({ id: payments.id, serverId: payments.serverId })
    .from(payments)
    .where(and(eq(payments.status, "paid"), lt(payments.createdAt, stale), gt(payments.createdAt, floor)))
    .orderBy(sql\`\${payments.createdAt} ASC\`)
    .limit(25);
  let delivered = 0, failed = 0;
  for (const p of rows) {
    try {
      if (!p.serverId) await applyPremiumFromPayment(p.id);
      else await deliverPayment(p.id, 2);
      delivered++;
    } catch (e) {
      failed++;
      const detail = e instanceof Error ? e.message : String(e);
      console.error("[retry-delivery]", p.id, detail);
      try { await notify("GAMEPORT retry-delivery failed: " + p.id + " - " + detail); } catch {}
    }
  }
  return NextResponse.json({ ok: true, scanned: rows.length, delivered, failed });
}
export async function POST(req: NextRequest) { return GET(req); }
`;
wr("app/api/cron/retry-delivery/route.ts", RETRY);
out.push("cron/retry-delivery created: paid-but-undelivered orders are recovered");
bk("vercel.json");
const vj = JSON.parse(nobom(rd("vercel.json")));
vj.crons = vj.crons ?? [];
if (!vj.crons.some(c => c.path === "/api/cron/retry-delivery")) {
  vj.crons.push({ path: "/api/cron/retry-delivery", schedule: "30 3 * * *" });
}
wr("vercel.json", JSON.stringify(vj, null, 2) + "\n");
out.push("vercel.json: retry-delivery cron registered (daily, Hobby-safe)");
console.log("\n=== APPLIED ===");
out.forEach(x => console.log("  OK  " + x));
if (warn.length) { console.log("\n=== WARNINGS ==="); warn.forEach(x => console.log("  !!  " + x)); }
console.log("");