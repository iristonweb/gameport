import { NextRequest, NextResponse } from "next/server";
import { and, eq, gt, lt, or, sql } from "drizzle-orm";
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
    .where(and(or(eq(payments.status, "paid"), and(eq(payments.status, "delivering"), lt(payments.paidAt, new Date(Date.now() - 10 * 60 * 1000)))), lt(payments.createdAt, stale), gt(payments.createdAt, floor)))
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
