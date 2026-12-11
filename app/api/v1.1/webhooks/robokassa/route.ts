import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getProvider } from "@/lib/payments";
import { deliverPayment } from "@/lib/delivery";
import { applyPremiumFromPayment } from "@/lib/premium";
import { db } from "../../../../../packages/db/src/client";
import { payments } from "../../../../../packages/db/src/schema";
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
    } catch { /* retry via cron/worker */ }
  }
  return new NextResponse("OK" + (r.paymentId ? ":" + r.paymentId : ""));
}