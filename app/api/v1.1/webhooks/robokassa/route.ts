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