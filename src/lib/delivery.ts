import { and, eq, sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { payments, paymentItems, servers, shopProducts, auditLogs } from "../../packages/db/src/schema";
import { withRcon } from "./rcon";
import { resolveRconPassword } from "./rcon-compat";
import { applyPremiumFromPayment } from "./premium";
import { isRconTemplateSafe } from "./shop";
export async function grantPro(paymentId: string): Promise<void> {
  await applyPremiumFromPayment(paymentId);
}
const STALE_DELIVERING_MS = 10 * 60 * 1000;
export async function deliverPayment(paymentId: string, attempt: number): Promise<void> {
  const [pay] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
  if (!pay || pay.status === "fulfilled") return;
  if (!pay.serverId) { await applyPremiumFromPayment(paymentId); return; }
  // Atomic claim: only one concurrent caller (webhook / cron / worker) may deliver.
  // Fresh "delivering" means another call is in flight -> skip. Stale "delivering"
  // (crashed process) is recoverable after STALE_DELIVERING_MS.
  const [claimed] = await db
    .update(payments)
    .set({ status: "delivering" })
    .where(
      and(
        eq(payments.id, paymentId),
        sql`(${payments.status} = 'paid' OR (${payments.status} = 'delivering' AND ${payments.paidAt} < now() - interval '10 minutes'))`
      )
    )
    .returning({ id: payments.id });
  if (!claimed) return;
  try {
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
        try {
          await db.insert(auditLogs).values({
            action: "delivery.rcon",
            entity: "payment",
            entityId: paymentId,
            details: { serverId: pay.serverId, command: cmd, attempt },
          });
        } catch {}
        await db.update(paymentItems)
          .set({ deliveredAt: new Date(), deliveryAttempts: attempt, deliveryError: null })
          .where(eq(paymentItems.id, i.id));
      }
    });
    await db.update(payments).set({ status: "fulfilled", fulfilledAt: new Date() }).where(eq(payments.id, paymentId));
  } catch (error) {
    // Return to "paid" so cron retry-delivery can pick it up again.
    await db.update(payments)
      .set({ status: "paid" })
      .where(and(eq(payments.id, paymentId), eq(payments.status, "delivering")));
    throw error;
  }
}