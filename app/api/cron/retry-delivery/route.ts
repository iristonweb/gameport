import { NextRequest, NextResponse } from "next/server";
import { eq, and, lt } from "drizzle-orm";
import { db } from "../../../../packages/db/src/client";
import { payments } from "../../../../packages/db/src/schema";
import { deliverPayment } from "@/lib/delivery";
export const maxDuration = 30;
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || auth !== "Bearer " + secret) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const rows = await db.select().from(payments)
    .where(and(eq(payments.status, "paid"), lt(payments.paidAt, new Date(Date.now() - 60000))))
    .limit(5);
  let done = 0; let failed = 0;
  for (const p of rows) {
    try { await deliverPayment(p.id, 1); done++; }
    catch {
      failed++;
      if (p.paidAt && Date.now() - p.paidAt.getTime() > 86400000) {
        await db.update(payments).set({ status: "cancelled" }).where(eq(payments.id, p.id));
      }
    }
  }
  return NextResponse.json({ ok: true, done, failed });
}