import { NextRequest, NextResponse } from "next/server";
import { getProvider } from "@/lib/payments";
import { deliverPayment } from "@/lib/delivery";
export const maxDuration = 30;
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const headers: Record<string, string | null> = {};
  req.headers.forEach((v, k) => { headers[k] = v; });
  const provider = getProvider("robokassa");
  const r = await provider.verifyWebhook(raw, headers);
  if (!r.ok) return new NextResponse("FAIL:" + (r.error ?? ""), { status: 400 });
  if (r.paymentId) {
    try { await deliverPayment(r.paymentId, 1); } catch { /* cron retry-delivery подхватит */ }
  }
  return new NextResponse("OK" + (r.paymentId ? ":" + r.paymentId : ""));
}