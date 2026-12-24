# CRITICAL SOURCE FILES
root: C:\projects\GAMEPORT
generated: 2026-12-23T15:42:55.128Z

--- FILE: app/api/v1.1/webhooks/robokassa/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getProvider } from "@/lib/payments";
import { deliverPayment } from "@/lib/delivery";
import { applyPremiumFromPayment } from "@/lib/premium";
import { notify } from "@/lib/notify";
import { sendEmail } from "@/lib/email";
import { db } from "../../../../../packages/db/src/client";
import { payments, users } from "../../../../../packages/db/src/schema";
export const maxDuration = 30;
async function safeNotify(message: string): Promise<void> {
  try {
    await notify(message);
  } catch (error) {
    console.error("[robokassa] notify failed", error instanceof Error ? error.message : error);
  }
}
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const headers: Record<string, string | null> = {};
  req.headers.forEach((v, k) => { headers[k] = v; });
  const r = await getProvider("robokassa").verifyWebhook(raw, headers);
  if (!r.ok) return new NextResponse("FAIL:" + (r.error ?? ""), { status: 400 });
  if (r.paymentId) {
    const paymentId = r.paymentId;
    const [pay] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
    const amount = pay ? (pay.amount / 100).toFixed(0) : "?";
    try {
      if (pay && !pay.serverId) await applyPremiumFromPayment(paymentId);
      else await deliverPayment(paymentId, 1);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      // There is no payment retry in cron/daily-refresh, so a silent catch here
      // means a paid order is never delivered and nobody learns about it.
      console.error("[robokassa] delivery failed", { paymentId, detail });
      await safeNotify("⚠️ Выдача не выполнена: payment " + paymentId + " - " + detail);
      return new NextResponse("OK:" + paymentId);
    }
    await safeNotify("💰 Оплата получена: " + amount + " ₽ (payment " + paymentId + ")");
    if (pay?.userId) {
      const [u] = await db
        .select({ email: users.email, name: users.name })
        .from(users)
        .where(eq(users.id, pay.userId))
        .limit(1);
      if (u?.email) {
        try {
          await sendEmail(
            u.email,
            "GAMEPORT: оплата получена",
            "<p>Спасибо! Платёж на " + amount + " ₽ обработан.</p>"
          );
        } catch (error) {
          console.error("[robokassa] email failed", error instanceof Error ? error.message : error);
        }
      }
    }
  }
  return new NextResponse("OK" + (r.paymentId ? ":" + r.paymentId : ""));
}

--- FILE: src/lib/payments/robokassa.ts ---
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { PaymentProvider, CreatePaymentArgs, CreatePaymentResult, WebhookResult } from "./types";
import { db } from "../../../packages/db/src/client";
import { payments, paymentItems } from "../../../packages/db/src/schema";

const LOGIN = process.env.ROBOKASSA_LOGIN ?? "";
const P1 = process.env.ROBOKASSA_PASSWORD_1 ?? "";
const P2 = process.env.ROBOKASSA_PASSWORD_2 ?? "";
const md5 = (s: string) => createHash("md5").update(s).digest("hex");
const rub = (kopecks: number) => (kopecks / 100).toFixed(2);

function shpPairs(userId: string, serverId: string | null): string[] {
  const p = ["Shp_UserId=" + userId];
  if (serverId) p.push("Shp_ServerId=" + serverId);
  return p.sort();
}

export const robokassa: PaymentProvider = {
  name: "robokassa",
  async createPayment({ serverId, userId, items, returnUrl, failUrl }: CreatePaymentArgs): Promise<CreatePaymentResult> {
    const total = items.reduce((a, i) => a + i.price * i.quantity, 0);
    const externalId = "gp" + randomUUID().replace(/-/g, "");
    const isPro = /^(premium|pro|max)-/.test(items[0]?.productId ?? "");
    const [pay] = await db.insert(payments).values({
      externalId, provider: "robokassa", serverId, userId, amount: total, currency: "RUB", status: "pending",
      rawPayload: isPro ? { plan: items[0].productId } : null,
    }).returning();
    if (!isPro) {
      await db.insert(paymentItems).values(items.map((i) => ({ paymentId: pay.id, productId: i.productId, quantity: i.quantity, price: i.price })));
    }
    const outSum = rub(total);
    const shp = shpPairs(userId, serverId);
    const sig = md5([LOGIN, outSum, externalId, P1, ...shp].join(":"));
    const params = new URLSearchParams({
      MerchantLogin: LOGIN, OutSum: outSum, InvId: externalId, Description: items.map((i) => i.name).join(", ").slice(0, 99),
      SignatureValue: sig, Encoding: "utf-8", Culture: "ru", SuccessURL: returnUrl, FailURL: failUrl, IsTest: process.env.ROBOKASSA_TEST === "1" ? "1" : "0",
    });
    for (const s of shp) { const [k, v] = s.split("="); params.set(k, v); }
    return { paymentId: pay.id, externalId, paymentUrl: "https://auth.robokassa.ru/Merchant/Index.aspx?" + params.toString(), amount: total, currency: "RUB" };
  },
  async verifyWebhook(rawBody: string): Promise<WebhookResult> {
    const b = new URLSearchParams(rawBody);
    const outSum = b.get("OutSum") ?? ""; const invId = b.get("InvId") ?? ""; const sig = (b.get("SignatureValue") ?? "").toLowerCase();
    const shp = [...b.entries()].filter(([k]) => k.startsWith("Shp_")).map(([k, v]) => k + "=" + v).sort();
    const expect = md5([outSum, invId, P2, ...shp].join(":")).toLowerCase();
    const sa = Buffer.from(sig, "utf8"); const sb = Buffer.from(expect, "utf8");
    if (sa.length !== sb.length || !timingSafeEqual(sa, sb)) return { ok: false, error: "bad_signature" };
    const [pay] = await db.select().from(payments).where(eq(payments.externalId, invId)).limit(1);
    if (!pay) return { ok: false, error: "not_found" };
    if (!Number.isFinite(Number(outSum)) || Math.abs(Number(outSum) - pay.amount / 100) > 0.01) return { ok: false, error: "amount_mismatch" };
    const [claimed] = await db.update(payments)
      .set({ status: "paid", paidAt: new Date(), rawPayload: { ...(pay.rawPayload as object ?? {}), webhook: Object.fromEntries(b) } })
      .where(and(eq(payments.id, pay.id), eq(payments.status, "pending")))
      .returning({ id: payments.id });
    if (!claimed) return { ok: true };
    return { ok: true, paymentId: pay.id };
  },
};

--- FILE: app/api/v1.1/shop/payments/route.ts ---
import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../../packages/db/src/client";
import { payments, serverClaims } from "../../../../../packages/db/src/schema";
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { headers } from "next/headers";
export const dynamic = "force-dynamic";
export async function GET() {
  // gp:anon-rate-limit
    const __h = await headers();
    const __ip = __h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? (__h.get("x-real-ip") ?? "unknown");
    if (!(await rateLimit("api:api:v1:1:shop:payments:" + sha256(__ip), 120, 60000))) {
      return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
    }

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const claims = await db.select({ serverId: serverClaims.serverId }).from(serverClaims).where(eq(serverClaims.userId, user.id));
  const ids = claims.map((c) => c.serverId);
  const mine = await db.select().from(payments).where(eq(payments.userId, user.id));
  const owned = ids.length ? await db.select().from(payments).where(inArray(payments.serverId, ids)) : [];
  const map = new Map([...mine, ...owned].map((p) => [p.id, p]));
  return NextResponse.json({ payments: [...map.values()] });
}

--- FILE: app/api/v1.1/shop/checkout/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { getProvider } from "@/lib/payments";
import { db } from "../../../../../packages/db/src/client";
import { shopProducts, servers } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const Body = z.object({
  serverId: z.uuid(),
  items: z.array(z.object({ productId: z.uuid(), quantity: z.number().int().min(1).max(99) })).min(1).max(20),
});
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("checkout:" + sha256(user.id + ":" + ip), 20, 60000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const { serverId, items } = body.data;
  const [srv] = await db.select({ id: servers.id }).from(servers).where(eq(servers.id, serverId)).limit(1);
  if (!srv) return NextResponse.json({ error: "SERVER_NOT_FOUND" }, { status: 404 });
  const ids = items.map((i) => i.productId);
  const rows = await db.select().from(shopProducts)
    .where(and(inArray(shopProducts.id, ids), eq(shopProducts.serverId, serverId), eq(shopProducts.isActive, true)));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const cart = [];
  for (const i of items) {
    const p = byId.get(i.productId);
    if (!p) return NextResponse.json({ error: "PRODUCT_NOT_FOUND", productId: i.productId }, { status: 404 });
    const price = Number(p.priceRub ?? 0);
    if (price <= 0) return NextResponse.json({ error: "PRODUCT_NOT_FIAT", productId: i.productId }, { status: 400 });
    if (p.stock !== null && Number(p.stock) < i.quantity) {
      return NextResponse.json({ error: "OUT_OF_STOCK", productId: i.productId }, { status: 409 });
    }
    // shop_products.price_rub is RUBLES; payment provider expects kopecks.
    cart.push({ productId: p.id, quantity: i.quantity, price: Math.round(price * 100), name: p.name });
  }
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const result = await getProvider().createPayment({
    serverId,
    userId: user.id,
    items: cart,
    returnUrl: site + "/dashboard/billing?paid=1",
    failUrl: site + "/servers/" + serverId + "/shop?paid=0",
  });
  return NextResponse.json(result);
}


--- FILE: src/lib/rcon-compat.ts ---
import net from "node:net";
import { eq } from "drizzle-orm";
import { createDecipheriv } from "node:crypto";
import { db } from "../../packages/db/src/client";
import { servers } from "../../packages/db/src/schema";
import { isRconTemplateSafe } from "./shop";
export type RconResult = { success: boolean; output?: string; error?: string };
const ENC_KEY = process.env.RCON_ENCRYPTION_KEY ?? "";
/** Accepts AES-256-GCM envelope (iv16+tag16+ct) or legacy plaintext. */
export function resolveRconPassword(stored: string | null | undefined): string | null {
  const raw = String(stored ?? "").trim();
  if (!raw) return null;
  if (ENC_KEY && /^[A-Za-z0-9+/=]+$/.test(raw)) {
    try {
      const buf = Buffer.from(raw, "base64");
      if (buf.length >= 33) {
        const d = createDecipheriv("aes-256-gcm", Buffer.from(ENC_KEY, "hex"), buf.subarray(0, 16));
        d.setAuthTag(buf.subarray(16, 32));
        return Buffer.concat([d.update(buf.subarray(32)), d.final()]).toString("utf8");
      }
    } catch {
      // not an envelope: fall through to legacy plaintext
    }
  }
  return raw;
}
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function buildPacket(id: number, type: number, body: string): Buffer {
  const bodyBuf = Buffer.from(body, "utf8");
  const size = 4 + 4 + bodyBuf.length + 2;
  const buf = Buffer.alloc(size + 4);
  buf.writeInt32LE(size, 0);
  buf.writeInt32LE(id, 4);
  buf.writeInt32LE(type, 8);
  bodyBuf.copy(buf, 12);
  buf.writeUInt8(0, 12 + bodyBuf.length);
  buf.writeUInt8(0, 13 + bodyBuf.length);
  return buf;
}
function exec(host: string, port: number, password: string, command: string): Promise<RconResult> {
  return new Promise<RconResult>((resolve) => {
    let settled = false;
    let buffer = Buffer.alloc(0);
    let authed = false;
    let response = "";
    const AUTH_ID = 1;
    const CMD_ID = 2;
    const socket = net.createConnection({ host, port });
    const timer = setTimeout(() => finish({ success: false, error: "RCON_TIMEOUT" }), 9000);
    function finish(result: RconResult) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { socket.destroy(); } catch {}
      resolve(result);
    }
    function process() {
      while (buffer.length >= 4) {
        const size = buffer.readInt32LE(0);
        if (size < 10 || size > 1048576) { finish({ success: false, error: "RCON_BAD_PACKET" }); return; }
        if (buffer.length < size + 4) return;
        const packet = buffer.subarray(4, size + 4);
        buffer = buffer.subarray(size + 4);
        const id = packet.readInt32LE(0);
        const type = packet.readInt32LE(4);
        const body = packet.subarray(8, Math.max(8, packet.length - 2)).toString("utf8");
        if (type === 2) {
          if (id === -1) { finish({ success: false, error: "RCON_AUTH_FAILED" }); return; }
          if (!authed) {
            authed = true;
            socket.write(buildPacket(CMD_ID, 2, command));
          }
          continue;
        }
        if (type === 0) {
          // Ignore the empty pre-auth RESPONSE_VALUE some servers emit.
          if (!authed) continue;
          if (id === CMD_ID) {
            response += body;
            finish({ success: true, output: response.trim() });
            return;
          }
        }
      }
    }
    socket.on("connect", () => socket.write(buildPacket(AUTH_ID, 3, password)));
    socket.on("data", (chunk: Buffer) => { buffer = Buffer.concat([buffer, chunk]); process(); });
    socket.on("error", (err: Error) => finish({ success: false, error: err.message }));
    socket.on("close", () => {
      if (authed) finish({ success: true, output: response.trim() });
      else finish({ success: false, error: "RCON_CONNECTION_CLOSED" });
    });
  });
}
export async function sendRconCommand(
  serverId: string,
  command: string,
  delayMs = 500
): Promise<RconResult> {
  const cmd = String(command ?? "").trim();
  if (!cmd) return { success: false, error: "EMPTY_COMMAND" };
  if (!isRconTemplateSafe(cmd)) return { success: false, error: "UNSAFE_RCON_COMMAND" };
  const [row] = await db.select().from(servers).where(eq(servers.id, serverId)).limit(1);
  if (!row) return { success: false, error: "SERVER_NOT_FOUND" };
  const host = String(row.address ?? "").trim();
  const port = Number(row.rconPort ?? row.port ?? 0);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
    return { success: false, error: "RCON_ENDPOINT_INVALID" };
  }
  const password = resolveRconPassword(row.rconPassword);
  if (!password) return { success: false, error: "RCON_NOT_CONFIGURED" };
  await sleep(Math.max(0, Math.min(5000, Number(delayMs) || 0)));
  return exec(host, port, password, cmd);
}


--- FILE: src/lib/rcon.ts ---
import { createConnection, Socket } from "node:net";
const SERVERDATA_AUTH = 3, SERVERDATA_AUTH_RESP = 2, SERVERDATA_CMD = 2, SERVERDATA_RESP = 0;
export class RconClient {
  private sock!: Socket; private reqId = 1; private authed = false;
  constructor(private host: string, private port: number, private password: string) {}
  async connect(): Promise<void> {
    return new Promise((res, rej) => {
      this.sock = createConnection({ host: this.host, port: this.port });
      this.sock.once("connect", () => res());
      this.sock.once("error", rej);
      this.sock.setTimeout(5000, () => rej(new Error("timeout")));
    });
  }
  private async send(type: number, body: string): Promise<{ id: number; type: number; body: string }> {
    const id = this.reqId++;
    const bodyBuf = Buffer.from(body, "utf8");
    const pkt = Buffer.alloc(14 + bodyBuf.length);
    pkt.writeInt32LE(10 + bodyBuf.length, 0);
    pkt.writeInt32LE(id, 4); pkt.writeInt32LE(type, 8);
    bodyBuf.copy(pkt, 12); pkt.writeInt16LE(0, 12 + bodyBuf.length);
    return new Promise((res, rej) => {
      const on = (data: Buffer) => {
        let off = 0;
        while (off + 12 <= data.length) {
          const size = data.readInt32LE(off);
          if (off + 4 + size > data.length) break;
          const rid = data.readInt32LE(off + 4);
          const t = data.readInt32LE(off + 8);
          const b = data.subarray(off + 12, off + 4 + size - 2).toString("utf8");
          if (rid === id || (type === SERVERDATA_AUTH && rid === -1)) {
            this.sock.off("data", on);
            res({ id: rid, type: t, body: b });
            return;
          }
          off += 4 + size;
        }
      };
      this.sock.on("data", on);
      this.sock.write(pkt);
      setTimeout(() => { this.sock.off("data", on); rej(new Error("response_timeout")); }, 6000);
    });
  }
  async auth(): Promise<void> {
    const r = await this.send(SERVERDATA_AUTH, this.password);
    if (r.id === -1) throw new Error("rcon_auth_failed");
    this.authed = true;
  }
  async command(cmd: string): Promise<string> {
    if (!this.authed) await this.auth();
    const r = await this.send(SERVERDATA_CMD, cmd);
    return r.body;
  }
  async close() { try { this.sock.end(); } catch {} }
}
export async function withRcon<T>(host: string, port: number, password: string, fn: (c: RconClient) => Promise<T>): Promise<T> {
  const c = new RconClient(host, port, password);
  await c.connect(); try { return await fn(c); } finally { await c.close(); }
}

--- FILE: app/api/cron/retry-delivery/route.ts ---
import { NextRequest, NextResponse } from "next/server";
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
    .orderBy(sql`${payments.createdAt} ASC`)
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


--- FILE: src/lib/delivery.ts ---
import { eq } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { payments, paymentItems, servers, shopProducts } from "../../packages/db/src/schema";
import { withRcon } from "./rcon";
import { resolveRconPassword } from "./rcon-compat";
import { applyPremiumFromPayment } from "./premium";
import { isRconTemplateSafe } from "./shop";
export async function grantPro(paymentId: string): Promise<void> {
  await applyPremiumFromPayment(paymentId);
}
export async function deliverPayment(paymentId: string, attempt: number): Promise<void> {
  const [pay] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
  if (!pay || pay.status !== "paid") return;
  if (!pay.serverId) { await applyPremiumFromPayment(paymentId); return; }
  const [srv] = await db.select().from(servers).where(eq(servers.id, pay.serverId)).limit(1);
  if (!srv) throw new Error("server_missing");
  const password = resolveRconPassword(srv.rconPassword);
  if (!password) throw new Error("rcon_not_configured");
  const items = await db
    .select({ i: paymentItems, p: shopProducts })
    .from(paymentItems)
    .leftJoin(shopProducts, eq(paymentItems.productId, shopProducts.id))
    .where(eq(paymentItems.paymentId, paymentId));
  const steamId = String(pay.userId ?? "").replace("steam:", "");
  const port = Number(srv.rconPort ?? srv.port);
  await withRcon(srv.address, port, password, async (c) => {
    for (const { i, p } of items) {
      if (i.deliveredAt) continue;
      const tpl = String(p?.rconCommand ?? "");
      if (!tpl) {
        await db.update(paymentItems)
          .set({ deliveredAt: new Date(), deliveryAttempts: attempt, deliveryError: "manual_delivery_required" })
          .where(eq(paymentItems.id, i.id));
        continue;
      }
      const cmd = tpl
        .replace(/\{steamId\}/g, steamId)
        .replace(/\{userId\}/g, String(pay.userId ?? ""))
        .replace(/\{quantity\}/g, String(i.quantity ?? 1))
        .replace(/\{qty\}/g, String(i.quantity ?? 1))
        .replace(/\{productId\}/g, String(i.productId ?? ""))
        .replace(/\{orderId\}/g, String(paymentId));
      if (!isRconTemplateSafe(cmd)) throw new Error("unsafe_rcon_command");
      await c.command(cmd);
      await db.update(paymentItems)
        .set({ deliveredAt: new Date(), deliveryAttempts: attempt, deliveryError: null })
        .where(eq(paymentItems.id, i.id));
    }
  });
  await db.update(payments).set({ status: "fulfilled", fulfilledAt: new Date() }).where(eq(payments.id, paymentId));
}


--- FILE: workers/delivery.ts ---
import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { deliverPayment } from "../src/lib/delivery";
const connection = new IORedis(process.env.REDIS_URL!, { maxRetriesPerRequest: null });
export const deliveryQueue = new Queue("rcon-delivery", { connection });
const worker = new Worker("rcon-delivery", async (job) => {
  const { paymentId } = job.data as { paymentId: string };
  await deliverPayment(paymentId, job.attemptsMade + 1);
}, { connection, concurrency: 3 });
worker.on("failed", (job, err) => {
  console.error(`[delivery] failed ${job?.id}: ${err.message}`);
});
worker.on("completed", (job) => {
  console.log(`[delivery] ok ${job.id}`);
});
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.on(sig, async () => { await worker.close(); await deliveryQueue.close(); connection.disconnect(); process.exit(0); });
}
console.log("[delivery] worker started");
await new Promise(() => {});

--- FILE: app/api/auth/steam/callback/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { validateSteamAssertion, verifySteamState, fetchSteamProfile, STEAM_STATE_COOKIE } from "@/lib/auth/steam";
import { setSessionCookie, getSessionUser, type SessionUser } from "@/lib/auth/session";
import { getRequestOrigin } from "@/lib/http/origin";
import { db } from "../../../../../packages/db/src/client";
import { users } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
function fail(origin: string, code: string) {
  const res = NextResponse.redirect(origin + "/login?error=" + code);
  res.cookies.delete(STEAM_STATE_COOKIE);
  res.cookies.delete("gp_auth_next");
  return res;
}
export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req);
  const url = new URL(req.url);
  const cookieState = verifySteamState(req.cookies.get(STEAM_STATE_COOKIE)?.value);
  const queryState = url.searchParams.get("state");
  if (!cookieState || !queryState || cookieState !== queryState) {
    return fail(origin, "state_mismatch");
  }
  const result = await validateSteamAssertion(url.searchParams, origin);
  if ("error" in result) {
    return fail(origin, result.error);
  }
  const profile = await fetchSteamProfile(result.steamId);
  const current = await getSessionUser();
  const isLocalSession =
    !!current && (!current.steamId || String(current.steamId).startsWith("local:"));
  try {
    if (isLocalSession && current) {
      const [existingSteamUser] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.steamId, profile.steamId))
        .limit(1);
      if (existingSteamUser && existingSteamUser.id !== current.id) {
        return fail(origin, "steam_already_bound");
      }
      const [updated] = await db
        .update(users)
        .set({
          steamId: profile.steamId,
          name: profile.name,
          image: profile.avatar,
        })
        .where(eq(users.id, current.id))
        .returning();
      if (!updated) {
        return fail(origin, "db_unavailable");
      }
      const sessionUser: SessionUser = {
        id: updated.id,
        steamId: updated.steamId ?? profile.steamId,
        name: updated.name ?? profile.name,
        avatar: updated.image ?? profile.avatar,
        isPro: !!updated.isPro,
      };
      await setSessionCookie(sessionUser);
      const ok = NextResponse.redirect(origin + "/dashboard/profile?bound=1");
      ok.cookies.delete(STEAM_STATE_COOKIE);
      ok.cookies.delete("gp_auth_next");
      return ok;
    }
    const userId = "steam:" + profile.steamId;
    let isPro = false;
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.steamId, profile.steamId))
      .limit(1);
    if (existing.length > 0) {
      isPro = !!existing[0].isPro;
      await db
        .update(users)
        .set({ name: profile.name, image: profile.avatar })
        .where(eq(users.id, existing[0].id));
    } else {
      await db.insert(users).values({
        id: userId,
        steamId: profile.steamId,
        name: profile.name,
        image: profile.avatar,
      });
    }
    const sessionUser: SessionUser = {
      id: existing[0]?.id ?? userId,
      steamId: profile.steamId,
      name: profile.name,
      avatar: profile.avatar,
      isPro,
    };
    await setSessionCookie(sessionUser);
    const next = req.cookies.get("gp_auth_next")?.value;
    const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
    const ok = NextResponse.redirect(origin + target);
    ok.cookies.delete(STEAM_STATE_COOKIE);
    ok.cookies.delete("gp_auth_next");
    return ok;
  } catch (e) {
    console.error("[steam-callback]", e);
    return fail(origin, "db_unavailable");
  }
}

--- FILE: app/api/auth/steam/login/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { buildSteamLoginUrl, createSteamState, signSteamState, STEAM_STATE_COOKIE, stateCookieOptions } from "@/lib/auth/steam";
import { getRequestOrigin } from "@/lib/http/origin";

export const NEXT_COOKIE = "gp_auth_next";

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req);
  const state = createSteamState();
  const returnTo = origin + "/api/auth/steam/callback?state=" + state;
  const loginUrl = buildSteamLoginUrl(returnTo, origin + "/");
  const next = req.nextUrl.searchParams.get("next");
  const res = NextResponse.redirect(loginUrl);
  res.cookies.set(STEAM_STATE_COOKIE, signSteamState(state), stateCookieOptions());
  if (next && next.startsWith("/") && !next.startsWith("//")) res.cookies.set(NEXT_COOKIE, next, { ...stateCookieOptions(), httpOnly: true });
  return res;
}

--- FILE: src/lib/auth/steam.ts ---
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const STEAM_OPENID = "https://steamcommunity.com/openid/login";
const OPENID_NS = "http://specs.openid.net/auth/2.0";
export const STEAM_STATE_COOKIE = "gp_steam_state";
const STATE_TTL_MS = 10 * 60 * 1000;

function authSecret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("Интеграция временно недоступна. Попробуй позже.");
  return s;
}

export function getSteamIdFromClaimedId(claimedId: string | null): string | null {
  if (!claimedId) return null;
  const m = claimedId.match(/^https:\/\/steamcommunity\.com\/openid\/id\/(7656119\d{10})$/);
  return m ? m[1] : null;
}

export function createSteamState(): string { return randomBytes(24).toString("hex"); }
function stateSignature(state: string): string { return createHmac("sha256", authSecret()).update(state).digest("base64url"); }
export function signSteamState(state: string): string { return state + "." + stateSignature(state); }
export function verifySteamState(signed: string | undefined): string | null {
  if (!signed) return null;
  const dot = signed.lastIndexOf(".");
  if (dot < 0) return null;
  const state = signed.slice(0, dot);
  const sig = signed.slice(dot + 1);
  const expected = stateSignature(state);
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return state;
}

export function buildSteamLoginUrl(returnTo: string, realm: string): string {
  const params = new URLSearchParams({
    "openid.ns": OPENID_NS,
    "openid.mode": "checkid_setup",
    "openid.return_to": returnTo,
    "openid.realm": realm,
    "openid.identity": OPENID_NS + "/identifier_select",
    "openid.claimed_id": OPENID_NS + "/identifier_select",
  });
  return STEAM_OPENID + "?" + params.toString();
}

export async function validateSteamAssertion(query: URLSearchParams, expectedOrigin: string): Promise<{ steamId: string } | { error: string }> {
  if (query.get("openid.ns") !== OPENID_NS) return { error: "bad_ns" };
  if (query.get("openid.mode") !== "id_res") return { error: "cancelled" };
  const claimed = query.get("openid.claimed_id") ?? "";
  if (claimed !== query.get("openid.identity")) return { error: "identity_mismatch" };
  const steamId = getSteamIdFromClaimedId(claimed);
  if (!steamId) return { error: "invalid_claimed_id" };

  const returnTo = query.get("openid.return_to");
  if (!returnTo) return { error: "missing_return_to" };
  let rt: URL;
  try { rt = new URL(returnTo); } catch { return { error: "bad_return_to" }; }
  const exp = new URL(expectedOrigin);
  if (rt.origin !== exp.origin) return { error: "return_to_mismatch" };
  if (!rt.pathname.startsWith("/api/auth/steam/callback")) return { error: "return_to_mismatch" };
  const realm = query.get("openid.realm");
  if (realm) { try { if (new URL(realm).origin !== exp.origin) return { error: "realm_mismatch" }; } catch { return { error: "realm_mismatch" }; } }

  const body = new URLSearchParams();
  for (const [k, v] of query.entries()) if (k.startsWith("openid.")) body.set(k, v);
  body.set("openid.mode", "check_authentication");

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(STEAM_OPENID, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      const text = await res.text();
      if (!res.ok) { console.error("[steam] check_authentication HTTP", res.status, text.slice(0, 300)); return { error: "steam_unreachable" }; }
      if (/(^|\r?\n)is_valid\s*:\s*true(\r?\n|$)/.test(text)) return { steamId };
      console.error("[steam] check_authentication raw:", JSON.stringify(text), "sent:", body.toString().slice(0, 600));
      if (attempt === 0) { await new Promise((r) => setTimeout(r, 400)); continue; }
      return { error: "assertion_invalid" };
    } catch (e) {
      console.error("[steam] check_authentication fetch error:", (e as Error).message);
      if (attempt === 0) { await new Promise((r) => setTimeout(r, 400)); continue; }
      return { error: "steam_unreachable" };
    }
  }
  return { error: "assertion_invalid" };
}

export type SteamProfile = { steamId: string; name: string; avatar: string | null };
export async function fetchSteamProfile(steamId: string): Promise<SteamProfile> {
  const apiKey = process.env.AUTH_STEAM_API_KEY;
  if (apiKey) {
    try {
      const url = "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=" + apiKey + "&steamids=" + steamId;
      const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10000) });
      if (res.ok) {
        const data = await res.json();
        const p = data?.response?.players?.[0];
        if (p?.steamid === steamId) return { steamId, name: p.personaname ?? ("Player " + steamId.slice(-4)), avatar: p.avatarfull ?? null };
      }
    } catch { /* fallback */ }
  }
  return { steamId, name: "Player " + steamId.slice(-4), avatar: null };
}

export function stateCookieOptions() {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", maxAge: STATE_TTL_MS / 1000, path: "/" };
}

--- FILE: src/lib/auth/session-server.ts ---
import { eq } from "drizzle-orm";
import { db } from "../../../packages/db/src/client";
import { users } from "../../../packages/db/src/schema";
import { getSessionUser, type SessionUser } from "./session";
export {
  SESSION_COOKIE,
  createSessionToken,
  verifySessionToken,
  setSessionCookie,
  clearSessionCookie,
  getSessionUser,
} from "./session";
export type { SessionUser } from "./session";
function secondsFromTimestamp(value: Date | number | string | null | undefined): number | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  const time = date.getTime();
  if (!Number.isFinite(time)) return null;
  return Math.floor(time / 1000);
}
export async function getCheckedSessionUser(): Promise<SessionUser | null> {
  const token = await getSessionUser();
  if (!token) return null;
  try {
    const [row] = await db
      .select({
        id: users.id,
        steamId: users.steamId,
        name: users.name,
        image: users.image,
        customImage: users.customImage,
        isPro: users.isPro,
        passwordChangedAt: users.passwordChangedAt,
      })
      .from(users)
      .where(eq(users.id, token.id))
      .limit(1);
    if (!row) return null;
    const changedAtSec = secondsFromTimestamp(row.passwordChangedAt);
    if (changedAtSec !== null) {
      const tokenIat = Number(token.iat ?? 0);
      if (!tokenIat || tokenIat < changedAtSec) return null;
    }
    return {
      id: row.id,
      steamId: row.steamId ?? token.steamId,
      name: row.name ?? token.name,
      avatar: row.customImage ?? row.image ?? token.avatar,
      isPro: Boolean(row.isPro),
      iat: token.iat,
    };
  } catch (error) {
    // Fail closed: if DB check fails, do not trust stale JWT.
     
    console.error("[auth] session DB check failed", error instanceof Error ? error.message : "unknown");
    return null;
  }
}

--- FILE: src/lib/auth/session.ts ---
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
export const SESSION_COOKIE = "gp_session";
const SESSION_DAYS = 7;
export type SessionUser = {
  id: string;
  steamId: string;
  name: string;
  avatar: string | null;
  isPro: boolean;
  iat?: number;
};
function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("Интеграция временно недоступна. Попробуй позже.");
  return new TextEncoder().encode(secret);
}
export async function createSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({ steamId: user.steamId, name: user.name, avatar: user.avatar, isPro: user.isPro })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setIssuer("gameport")
    .setAudience("gameport-web")
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());
}
export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), { issuer: "gameport", audience: "gameport-web" });
    if (!payload.sub || !payload.steamId) return null;
    return {
      id: payload.sub,
      steamId: String(payload.steamId),
      name: String(payload.name ?? "Игрок"),
      avatar: (payload.avatar as string | null) ?? null,
      isPro: Boolean(payload.isPro),
      iat: Number(payload.iat ?? 0),
    };
  } catch {
    return null;
  }
}
export async function setSessionCookie(user: SessionUser) {
  const token = await createSessionToken(user);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
    path: "/",
  });
}
export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

--- FILE: src/lib/auth/guard.ts ---
import { NextResponse } from "next/server";
import { getCheckedSessionUser } from "./session-server";
type User = NonNullable<Awaited<ReturnType<typeof getCheckedSessionUser>>>;
export type GuardResult =
  | { ok: true; user: User }
  | { ok: false; response: NextResponse };
export function isRealSteamId(steamId?: string | null): boolean {
  const s = String(steamId ?? "").trim();
  if (!s) return false;
  if (s.startsWith("local:")) return false;
  return /^7656119\d{10}$/.test(s);
}
export async function requireRealSteam(): Promise<GuardResult> {
  const user = await getCheckedSessionUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }),
    };
  }
  if (!isRealSteamId(user.steamId)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "STEAM_BINDING_REQUIRED",
          message: "Привяжи Steam в кабинете: /dashboard/profile",
          bindUrl: "/dashboard/profile",
        },
        { status: 403 }
      ),
    };
  }
  return { ok: true, user };
}

--- FILE: src/lib/admin-auth.ts ---
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { resolveAdmin } from "@/lib/admin";
export async function requireAdmin() {
  const user = await getCheckedSessionUser();
  if (!user) return { ok: false as const, status: 401, error: "UNAUTHORIZED" };
  if (!(await resolveAdmin(user))) return { ok: false as const, status: 403, error: "FORBIDDEN" };
  return { ok: true as const, status: 200, error: "", user };
}


--- FILE: src/lib/security/hmac.ts ---
import { createHmac, timingSafeEqual } from "node:crypto";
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


--- FILE: app/api/diag/session/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { db } from "../../../../packages/db/src/client";
import { users } from "../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function maskId(id: string | null | undefined): string | null {
  if (!id) return null;
  if (id.length <= 8) return id[0] + "**";
  return id.slice(0, 4) + "**" + id.slice(-2);
}
export async function GET(req: NextRequest) {
  let authorized = false;
  let via = "";
  const session = await getCheckedSessionUser();
  if (session) {
    const [r] = await db.select({ role: users.role }).from(users).where(eq(users.id, session.id)).limit(1);
    if (r && (r.role === "admin" || r.role === "owner")) { authorized = true; via = "admin-session"; }
  }
  if (!authorized) {
    const secret = process.env.GP_DIAG_SECRET;
    const provided = req.headers.get("x-gp-diag");
    if (secret && secret.length >= 16 && provided === secret) { authorized = true; via = "secret"; }
  }
  if (!authorized) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value ?? null;
  const jwt = token ? await verifySessionToken(token) : null;
  let dbOk = false;
  let dbError: string | null = null;
  try {
    await db.select({ id: users.id }).from(users).limit(1);
    dbOk = true;
  } catch (error) {
    dbError = error instanceof Error ? error.message.slice(0, 180) : "unknown";
  }
  let userFound = false;
  let passwordChangedAt: number | null = null;
  let accepted = false;
  let identity: Record<string, unknown> | null = null;
  if (jwt) {
    try {
      const [row] = await db
        .select({
          id: users.id, steamId: users.steamId, name: users.name,
          role: users.role, isPro: users.isPro, passwordChangedAt: users.passwordChangedAt,
        })
        .from(users).where(eq(users.id, jwt.id)).limit(1);
      userFound = Boolean(row);
      if (row) {
        const changed = row.passwordChangedAt ? Math.floor(new Date(row.passwordChangedAt).getTime() / 1000) : null;
        passwordChangedAt = changed;
        const iat = Number(jwt.iat ?? 0);
        accepted = changed === null || (iat > 0 && iat >= changed);
        identity = {
          id: maskId(row.id), role: row.role ?? null, isPro: Boolean(row.isPro),
          steamBound: Boolean(row.steamId) && !String(row.steamId).startsWith("local:"),
        };
      }
    } catch (error) {
      dbError = error instanceof Error ? error.message.slice(0, 180) : "unknown";
    }
  }
  return NextResponse.json({
    ok: true, via,
    env: {
      authSecretOk: (process.env.AUTH_SECRET ?? "").length >= 32,
      databaseUrlOk: Boolean(process.env.DATABASE_URL),
    },
    cookie: { present: Boolean(token), length: token?.length ?? 0 },
    jwt: { present: Boolean(jwt), sub: jwt ? maskId(jwt.id) : null, iat: jwt?.iat ?? null },
    db: { ok: dbOk, error: dbError },
    session: { userFound, passwordChangedAt, accepted, identity },
  });
}

--- FILE: app/api/admin/[resource]/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { count, desc, eq, ne, sql } from "drizzle-orm";
import crypto from "node:crypto";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
import { TIERS } from "@/lib/premium";
import { db } from "../../../../packages/db/src/client";
import {
  adminAudit,
  blogPosts,
  giveawayEntries,
  giveaways,
  payments,
  promoCodes,
  serverModeration,
  servers,
  serverVotes,
  tickets,
  users,
} from "../../../../packages/db/src/schema";
async function adminOnly() {
  const u = await getSessionUser();
  if (!u) return null;
  return (await resolveAdmin(u)) ? u : null;
}
async function audit(adminId: string, action: string, target: string | null, detail: unknown) {
  try {
    await db.insert(adminAudit).values({ adminId, action, target, detail: detail as any });
  } catch {}
}
function bad(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}
function slugify(value: string) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
async function ticketAction(id: string, action: string, response: string | null, adminId: string) {
  if (!id) return bad("ID_REQUIRED");
  if (action === "respond") {
    if (response == null || response.trim() === "") return bad("RESPONSE_REQUIRED");
    await db.update(tickets).set({ response: response.trim(), status: "answered" } as any).where(eq(tickets.id, id));
    await audit(adminId, "ticket.respond", id, null);
    return NextResponse.json({ ok: true });
  }
  if (action === "close") {
    await db.update(tickets).set({ status: "closed" } as any).where(eq(tickets.id, id));
    await audit(adminId, "ticket.close", id, null);
    return NextResponse.json({ ok: true });
  }
  if (action === "reopen") {
    await db.update(tickets).set({ status: "open" } as any).where(eq(tickets.id, id));
    await audit(adminId, "ticket.reopen", id, null);
    return NextResponse.json({ ok: true });
  }
  return bad("BAD_ACTION");
}
async function moderationAction(id: string, action: string, note: string | null, adminId: string) {
  if (!id) return bad("ID_REQUIRED");
  if (action !== "approve" && action !== "reject") return bad("BAD_ACTION");
  const [mod] = await db.select().from(serverModeration).where(eq(serverModeration.id, id)).limit(1);
  if (!mod) return bad("NOT_FOUND", 404);
  await db.update(serverModeration).set({
    status: action === "approve" ? "approved" : "rejected",
    decidedBy: adminId,
    decidedAt: new Date(),
    note,
  } as any).where(eq(serverModeration.id, id));
  await audit(adminId, "moderation." + action, id, { serverId: mod.serverId, note });
  if (action === "approve") {
    await db.update(servers).set({ status: "online" } as any).where(eq(servers.id, mod.serverId));
  } else {
    await db.update(servers).set({ status: "offline" } as any).where(eq(servers.id, mod.serverId));
  }
  return NextResponse.json({ ok: true });
}
export async function GET(_req: NextRequest, { params }: { params: Promise<{ resource: string }> }) {
  const admin = await adminOnly();
  if (!admin) return bad("FORBIDDEN", 403);
  const { resource } = await params;
  const today = new Date().toISOString().slice(0, 10);
  if (resource === "overview") {
    const [srv] = await db.select({ c: count() }).from(servers);
    const [on] = await db.select({ c: count() }).from(servers).where(eq(servers.status, "online"));
    const [usr] = await db.select({ c: count() }).from(users);
    const [prem] = await db.select({ c: count() }).from(users).where(ne(users.premiumTier, "free"));
    const [pay] = await db.select({ c: count() }).from(payments).where(eq(payments.status, "fulfilled"));
    const [rev] = await db.select({
      s: sql<number>`COALESCE(SUM(${payments.amount}), 0)::int`,
    }).from(payments).where(eq(payments.status, "fulfilled"));
    const [votes] = await db.select({ c: count() }).from(serverVotes).where(eq(serverVotes.votedDay, today));
    const [ticketsOpen] = await db.select({ c: count() }).from(tickets).where(ne(tickets.status, "closed"));
    const [modPending] = await db.select({ c: count() }).from(serverModeration).where(eq(serverModeration.status, "pending"));
    return NextResponse.json({
      stats: {
        servers: srv?.c ?? 0,
        online: on?.c ?? 0,
        users: usr?.c ?? 0,
        premium: prem?.c ?? 0,
        payments: pay?.c ?? 0,
        revenue: rev?.s ?? 0,
        votesToday: votes?.c ?? 0,
        ticketsOpen: ticketsOpen?.c ?? 0,
        moderationPending: modPending?.c ?? 0,
      },
    });
  }
  if (resource === "servers") {
    return NextResponse.json({ rows: await db.select().from(servers).orderBy(desc(servers.createdAt)).limit(200) });
  }
  if (resource === "users") {
    return NextResponse.json({ rows: await db.select().from(users).orderBy(desc(users.createdAt)).limit(200) });
  }
  if (resource === "payments") {
    return NextResponse.json({ rows: await db.select().from(payments).orderBy(desc(payments.createdAt)).limit(200) });
  }
  if (resource === "votes") {
    return NextResponse.json({ rows: await db.select().from(serverVotes).orderBy(desc(serverVotes.votedAt)).limit(200) });
  }
  if (resource === "giveaways") {
    return NextResponse.json({ rows: await db.select().from(giveaways).orderBy(desc(giveaways.createdAt)).limit(200) });
  }
  if (resource === "blog") {
    return NextResponse.json({ rows: await db.select().from(blogPosts).orderBy(desc(blogPosts.createdAt)).limit(200) });
  }
  if (resource === "promo") {
    return NextResponse.json({ rows: await db.select().from(promoCodes).orderBy(desc(promoCodes.createdAt)).limit(200) });
  }
  if (resource === "tickets") {
    return NextResponse.json({ rows: await db.select().from(tickets).orderBy(desc(tickets.createdAt)).limit(200) });
  }
  if (resource === "projects") {
    const res = await db.execute(sql`
      SELECT
        p.id,
        p.slug,
        p.name,
        p.description,
        p.logo,
        p.website,
        p.discord,
        p.vk,
        p.owner_id AS "ownerId",
        p.is_verified AS "isVerified",
        p.created_at AS "createdAt",
        COUNT(s.id)::int AS "serverCount",
        COUNT(s.id) FILTER (WHERE s.status = 'online')::int AS "onlineCount",
        COALESCE(SUM(s.current_players) FILTER (WHERE NOT s.players_suspect), 0)::int AS players,
        COALESCE(SUM(s.votes), 0)::int AS votes
      FROM projects p
      LEFT JOIN servers s ON s.project_id = p.id
      GROUP BY p.id
      ORDER BY p.created_at DESC
      LIMIT 200
    `);
    return NextResponse.json({ rows: ((res as any).rows ?? res) as any[] });
  }
  if (resource === "moderation") {
    const rows = await db.select({
      id: serverModeration.id,
      serverId: serverModeration.serverId,
      submitterId: serverModeration.submitterId,
      status: serverModeration.status,
      note: serverModeration.note,
      createdAt: serverModeration.createdAt,
      serverName: servers.name,
      serverAddress: servers.address,
      serverPort: servers.port,
    }).from(serverModeration)
      .leftJoin(servers, eq(serverModeration.serverId, servers.id))
      .orderBy(desc(serverModeration.createdAt))
      .limit(200);
    return NextResponse.json({ rows });
  }
  if (resource === "audit") {
    return NextResponse.json({ rows: await db.select().from(adminAudit).orderBy(desc(adminAudit.createdAt)).limit(200) });
  }
  return bad("UNKNOWN_RESOURCE", 404);
}
export async function POST(req: NextRequest, { params }: { params: Promise<{ resource: string }> }) {
  const admin = await adminOnly();
  if (!admin) return bad("FORBIDDEN", 403);
  const { resource } = await params;
  const b: any = await req.json().catch(() => null);
  if (!b) return bad("BODY_REQUIRED");
  if (resource === "giveaways") {
    if (!b.title || !b.prize) return bad("TITLE_PRIZE_REQUIRED");
    const days = Math.max(1, Math.min(365, Number(b.days ?? 7)));
    const [row] = await db.insert(giveaways).values({
      title: String(b.title),
      description: b.description ? String(b.description) : null,
      prize: String(b.prize),
      imageUrl: b.imageUrl ? String(b.imageUrl) : null,
      startDate: new Date(),
      endDate: new Date(Date.now() + days * 86400000),
      status: "active",
      participants: 0,
    } as any).returning();
    if (!row) return bad("INSERT_FAILED", 500);
    await audit(admin.id, "giveaway.create", row.id, { title: row.title });
    return NextResponse.json({ ok: true, id: row.id });
  }
  if (resource === "blog") {
    if (!b.title || !b.content) return bad("TITLE_CONTENT_REQUIRED");
    const slug = slugify(String(b.slug || b.title));
    if (!slug) return bad("SLUG_REQUIRED");
    const [row] = await db.insert(blogPosts).values({
      title: String(b.title),
      slug,
      content: String(b.content),
      category: String(b.category ?? "news"),
      excerpt: b.excerpt ? String(b.excerpt) : null,
      coverImage: b.coverImage ? String(b.coverImage) : null,
      tags: Array.isArray(b.tags) ? b.tags : [],
      authorId: admin.id,
      published: false,
    } as any).returning();
    if (!row) return bad("INSERT_FAILED", 500);
    await audit(admin.id, "blog.create", row.id, { title: row.title, slug: row.slug });
    return NextResponse.json({ ok: true, id: row.id });
  }
  if (resource === "promo") {
    if (!b.code || typeof b.discount !== "number") return bad("CODE_DISCOUNT_REQUIRED");
    const code = String(b.code).toUpperCase().trim();
    const discount = Number(b.discount);
    if (!code || discount < 0) return bad("BAD_PROMO");
    const [row] = await db.insert(promoCodes).values({
      code,
      discount,
      type: String(b.type ?? "percentage"),
      maxUses: typeof b.maxUses === "number" && b.maxUses > 0 ? b.maxUses : null,
      currentUses: 0,
      expiresAt: b.expiresAt ? new Date(String(b.expiresAt)) : null,
      isActive: true,
    } as any).returning();
    if (!row) return bad("INSERT_FAILED", 500);
    await audit(admin.id, "promo.create", row.id, { code: row.code });
    return NextResponse.json({ ok: true, id: row.id });
  }
  if (resource === "projects") {
    const name = String(b.name ?? "").trim();
    const slug = slugify(String(b.slug || name));
    if (!name || !slug) return bad("NAME_SLUG_REQUIRED");
    const dupRes = await db.execute(sql`SELECT id FROM projects WHERE slug = ${slug} LIMIT 1`);
    const dup = ((dupRes as any).rows ?? dupRes) as any[];
    if (dup.length > 0) return bad("SLUG_EXISTS", 409);
    const id = crypto.randomUUID();
    await db.execute(sql`
      INSERT INTO projects (
        id, slug, name, description, logo, website, discord, vk, owner_id, is_verified, created_at
      )
      VALUES (
        ${id}::uuid,
        ${slug},
        ${name},
        ${b.description ? String(b.description) : null},
        ${b.logo ? String(b.logo) : null},
        ${b.website ? String(b.website) : null},
        ${b.discord ? String(b.discord) : null},
        ${b.vk ? String(b.vk) : null},
        ${admin.id},
       