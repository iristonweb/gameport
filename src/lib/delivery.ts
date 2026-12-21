import { eq } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { payments, paymentItems, servers, products, users } from "../../packages/db/src/schema";
import { withRcon } from "./rcon";
import { resolveRconPassword } from "./rcon-compat";


export async function grantPro(paymentId: string): Promise<void> {
  const [pay] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
  if (!pay || pay.status !== "paid" || !pay.userId) return;
  const plan = (pay.rawPayload as { plan?: string } | null)?.plan ?? "pro-month";
  const days = plan === "pro-year" ? 365 : 30;
  const [u] = await db.select().from(users).where(eq(users.id, pay.userId)).limit(1);
  const base = u?.proExpiresAt && u.proExpiresAt > new Date() ? u.proExpiresAt : new Date();
  const until = new Date(base.getTime() + days * 86400000);
  await db.update(users).set({ isPro: true, proExpiresAt: until }).where(eq(users.id, pay.userId));
  await db.update(payments).set({ status: "fulfilled", fulfilledAt: new Date() }).where(eq(payments.id, paymentId));
}

export async function deliverPayment(paymentId: string, attempt: number): Promise<void> {
  const [pay] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
  if (!pay || pay.status !== "paid") return;
  if (!pay.serverId) { await grantPro(paymentId); return; }
  const [srv] = await db.select().from(servers).where(eq(servers.id, pay.serverId)).limit(1);
  if (!srv) throw new Error("server_missing");
  if (!srv.rconPassword) throw new Error("rcon_not_configured");
  const password = resolveRconPassword(srv.rconPassword);
  if (!password) throw new Error("rcon_not_configured");
  const items = await db.select({ i: paymentItems, p: products }).from(paymentItems).leftJoin(products, eq(paymentItems.productId, products.id)).where(eq(paymentItems.paymentId, paymentId));
  await withRcon(srv.address, srv.port, password, async (c) => {
    for (const { i, p } of items) {
      if (i.deliveredAt) continue;
      const cmd = (p?.rconCommand ?? "").replace("{steamId}", pay.userId?.replace("steam:", "") ?? "").replace("{userId}", pay.userId ?? "");
      if (!cmd) throw new Error("no_rcon_command");
      await c.command(cmd);
      await db.update(paymentItems).set({ deliveredAt: new Date(), deliveryAttempts: attempt, deliveryError: null }).where(eq(paymentItems.id, i.id));
    }
  });
  await db.update(payments).set({ status: "fulfilled", fulfilledAt: new Date() }).where(eq(payments.id, paymentId));
}