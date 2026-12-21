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