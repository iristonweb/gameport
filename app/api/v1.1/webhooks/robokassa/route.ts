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
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const headers: Record<string, string | null> = {};
  req.headers.forEach((v, k) => { headers[k] = v; });
  const r = await getProvider("robokassa").verifyWebhook(raw, headers);
  if (!r.ok) return new NextResponse("FAIL:" + (r.error ?? ""), { status: 400 });
  if (r.paymentId) {
    const [pay] = await db.select().from(payments).where(eq(payments.id, r.paymentId)).limit(1);
    try {
      if (pay && !pay.serverId) await applyPremiumFromPayment(r.paymentId);
      else await deliverPayment(r.paymentId, 1);
      const amount = pay ? (pay.amount / 100).toFixed(0) : "?";
      await notify("💳 Оплата получена: " + amount + " ₽ (payment " + r.paymentId + ")");
      if (pay?.userId) {
        const [u] = await db.select({ email: users.email, name: users.name }).from(users).where(eq(users.id, pay.userId)).limit(1);
        if (u?.email) await sendEmail(u.email, "GAMEPORT: оплата получена", "<p>Спасибо! Платёж на " + amount + " ₽ обработан.</p>");
      }
    } catch { /* retry via cron */ }
  }
  return new NextResponse("OK" + (r.paymentId ? ":" + r.paymentId : ""));
}