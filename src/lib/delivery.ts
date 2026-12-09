import { eq, sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { payments, paymentItems, servers, products } from "../../packages/db/src/schema";
import { withRcon } from "./rcon";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
const ENC_KEY = process.env.RCON_ENCRYPTION_KEY;
function decryptRcon(ciphertext: string): string {
  if (!ENC_KEY) throw new Error("RCON_ENCRYPTION_KEY not set");
  const buf = Buffer.from(ciphertext, "base64");
  const iv = buf.subarray(0, 16);
  const tag = buf.subarray(16, 32);
  const data = buf.subarray(32);
  const d = createDecipheriv("aes-256-gcm", Buffer.from(ENC_KEY, "hex"), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString("utf8");
}
export async function deliverPayment(paymentId: string, attempt: number): Promise<void> {
  const pay = (await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1))[0];
  if (!pay || pay.status !== "paid") return;
  const srv = (await db.select().from(servers).where(eq(servers.id, pay.serverId)).limit(1))[0];
  if (!srv) throw new Error("server_missing");
  const items = await db.select({ i: paymentItems, p: products }).from(paymentItems)
    .leftJoin(products, eq(paymentItems.productId, products.id))
    .where(eq(paymentItems.paymentId, paymentId));
  if (!srv.rconPassword) throw new Error("rcon_not_configured");
  let password: string;
  try { password = decryptRcon(srv.rconPassword); } catch { throw new Error("rcon_decrypt_failed"); }
  await withRcon(srv.address, srv.queryPort ?? srv.port, password, async (c) => {
    for (const { i, p } of items) {
      if (i.deliveredAt) continue;
      const cmd = (p?.rconCommand ?? "").replace("{userId}", pay.userId ?? "guest").replace("{steamId}", pay.userId?.replace("steam:", "") ?? "");
      if (!cmd) throw new Error(`no_rcon_command_for_${p?.name}`);
      const out = await c.command(cmd);
      await db.update(paymentItems).set({ deliveredAt: new Date(), deliveryAttempts: attempt, deliveryError: null }).where(eq(paymentItems.id, i.id));
    }
  });
  await db.update(payments).set({ status: "fulfilled", fulfilledAt: new Date() }).where(eq(payments.id, paymentId));
}