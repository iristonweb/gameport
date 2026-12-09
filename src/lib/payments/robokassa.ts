import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import type { PaymentProvider, CreatePaymentArgs, CreatePaymentResult, WebhookResult } from "./types";
import { db } from "../../../packages/db/src/client";
import { payments, paymentItems, servers, products } from "../../../packages/db/src/schema";
const MERCHANT_LOGIN = process.env.ROBOKASSA_LOGIN ?? "";
const PASSWORD_1 = process.env.ROBOKASSA_PASSWORD_1 ?? "";
const PASSWORD_2 = process.env.ROBOKASSA_PASSWORD_2 ?? "";
const IS_TEST = process.env.ROBOKASSA_TEST === "1";
function sign(...parts: string[]): string {
  return createHash("md5").update(parts.join(":")).digest("hex");
}
export const robokassa: PaymentProvider = {
  name: "robokassa",
  async createPayment({ serverId, userId, items, returnUrl, failUrl }) {
    const total = items.reduce((a, i) => a + i.price * i.quantity, 0);
    const [payment] = await db.insert(payments).values({
      externalId: `gp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      provider: "robokassa", serverId, userId, amount: total, currency: "RUB", status: "pending",
    }).returning();
    await db.insert(paymentItems).values(items.map((i) => ({
      paymentId: payment.id, productId: i.productId, quantity: i.quantity, price: i.price,
    })));
    const invDesc = items.map((i) => `${i.name} x${i.quantity}`).join(", ").slice(0, 99);
    const sig = sign(payment.externalId, String(total), "RUB", PASSWORD_1, `UserId=${userId}`, `ServerId=${serverId}`);
    const base = IS_TEST ? "https://auth.robokassa.ru/Merchant/Index" : "https://auth.robokassa.ru/Merchant/Index";
    const params = new URLSearchParams({
      MerchantLogin: MERCHANT_LOGIN, OutSum: String(total), Description: invDesc, SignatureValue: sig,
      InvId: payment.externalId, Encoding: "utf-8", Culture: "ru", OutSumCurrency: "RUB",
      SuccessURL: returnUrl, FailURL: failUrl,
      "Shp_UserId": userId, "Shp_ServerId": serverId,
    });
    return { paymentId: payment.id, externalId: payment.externalId, paymentUrl: `${base}?${params}`, amount: total, currency: "RUB" };
  },
  async verifyWebhook(rawBody, headers) {
    const body = new URLSearchParams(rawBody);
    const outSum = body.get("OutSum") ?? "";
    const invId = body.get("InvId") ?? "";
    const sig = (body.get("SignatureValue") ?? "").toLowerCase();
    const shpUserId = body.get("Shp_UserId") ?? "";
    const shpServerId = body.get("Shp_ServerId") ?? "";
    const expected = sign(outSum, invId, PASSWORD_2, `Shp_UserId=${shpUserId}`, `Shp_ServerId=${shpServerId}`).toLowerCase();
    if (sig !== expected) return { ok: false, error: "bad_signature" };
    const pay = await db.select().from(payments).where(eq(payments.externalId, invId)).limit(1);
    if (pay.length === 0) return { ok: false, error: "not_found" };
    if (pay[0].status !== "pending") return { ok: true, paymentId: pay[0].id };
    await db.update(payments).set({ status: "paid", paidAt: new Date(), rawPayload: Object.fromEntries(body) }).where(eq(payments.id, pay[0].id));
    return { ok: true, paymentId: pay[0].id };
  },
};