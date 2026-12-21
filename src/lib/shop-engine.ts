import { eq, and, desc, gte, sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { users, servers, shopProducts, shopOrders, transactions } from "../../packages/db/src/schema";
import { deductCredits, refundCredits } from "./wallet";
import { sendRconCommand } from "./rcon-compat";
export type ProductRow = {
  id: string;
  serverId: string;
  name: string;
  description: string | null;
  category: string;
  priceCredits: number;
  priceRub: number | null;
  rconCommand: string | null;
  rconDelayMs?: number | null;
  stock: number | null;
  maxPerUser: number | null;
  image: string | null;
  isActive: boolean;
  sortOrder?: number;
  createdAt?: Date;
};
export type OrderResult = {
  ok: boolean;
  orderId?: string;
  status?: string;
  error?: string;
  remainingCredits?: number;
};
export async function listProducts(serverId: string, category?: string): Promise<ProductRow[]> {
  const conditions = [eq(shopProducts.serverId, serverId), eq(shopProducts.isActive, true)];
  if (category) conditions.push(eq(shopProducts.category, category));
  const rows = await db
    .select()
    .from(shopProducts)
    .where(and(...conditions))
    .orderBy(shopProducts.sortOrder, desc(shopProducts.createdAt));
  return rows as ProductRow[];
}
export async function getProduct(productId: string): Promise<ProductRow | null> {
  const [row] = await db.select().from(shopProducts).where(eq(shopProducts.id, productId)).limit(1);
  return (row as ProductRow | undefined) ?? null;
}
export async function placeOrder(
  userId: string,
  productId: string,
  quantity = 1
): Promise<OrderResult> {
  const qty = Math.max(1, Math.floor(Number(quantity) || 1));
  const product = await getProduct(productId);
  if (!product || !product.isActive) {
    return { ok: false, error: "PRODUCT_NOT_FOUND" };
  }
  const totalCredits = Number(product.priceCredits || 0) * qty;
  if (totalCredits <= 0) {
    return { ok: false, error: "INVALID_PRICE" };
  }
  if (product.stock !== null && Number(product.stock) < qty) {
    return { ok: false, error: "OUT_OF_STOCK" };
  }
  if (product.maxPerUser !== null) {
    const [userOrders] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(shopOrders)
      .where(
        and(
          eq(shopOrders.userId, userId),
          eq(shopOrders.productId, productId),
          sql`${shopOrders.status} in ('pending','processing','delivered')`
        )
      );
    if ((userOrders?.count ?? 0) + qty > Number(product.maxPerUser)) {
      return { ok: false, error: "LIMIT_REACHED" };
    }
  }
  const [user] = await db
    .select({
      steamId: users.steamId,
      credits: users.credits,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) return { ok: false, error: "USER_NOT_FOUND" };
  if (Number(user.credits ?? 0) < totalCredits) return { ok: false, error: "INSUFFICIENT_CREDITS" };
  const deducted = await deductCredits(
    userId,
    totalCredits,
    `Purchase: ${product.name} x${qty}`,
    undefined,
    product.serverId
  );
  if (!deducted) return { ok: false, error: "DEDUCTION_FAILED" };
  if (product.stock !== null) {
    const [stockUpdated] = await db
      .update(shopProducts)
      .set({ stock: sql`${shopProducts.stock} - ${qty}` })
      .where(and(eq(shopProducts.id, productId), gte(shopProducts.stock, qty)))
      .returning({ stock: shopProducts.stock });
    if (!stockUpdated) {
      await refundCredits(userId, totalCredits, `Refund: out of stock for ${product.name}`, undefined);
      return { ok: false, error: "OUT_OF_STOCK" };
    }
  }
  const [order] = await db
    .insert(shopOrders)
    .values({
      userId,
      serverId: product.serverId,
      productId,
      quantity: qty,
      totalCredits,
      paymentMethod: "credits",
      status: "pending",
    } as any)
    .returning({ id: shopOrders.id });
  if (!order) {
    await refundCredits(userId, totalCredits, `Refund: order creation failed for ${product.name}`, undefined);
    return { ok: false, error: "ORDER_CREATION_FAILED" };
  }
  await deliverOrder(order.id, userId, String(user.steamId ?? ""), product, totalCredits).catch(() => {});
  const [updatedUser] = await db
    .select({ credits: users.credits })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return {
    ok: true,
    orderId: order.id,
    status: "pending",
    remainingCredits: Number(updatedUser?.credits ?? 0),
  };
}
async function deliverOrder(
  orderId: string,
  userId: string,
  steamId: string,
  product: ProductRow,
  totalCredits: number
): Promise<void> {
  try {
    await db
      .update(shopOrders)
      .set({ status: "processing", updatedAt: new Date() } as any)
      .where(eq(shopOrders.id, orderId));
    if (!product.rconCommand) {
      await db
        .update(shopOrders)
        .set({
          status: "delivered",
          deliveredAt: new Date(),
          updatedAt: new Date(),
        } as any)
        .where(eq(shopOrders.id, orderId));
      return;
    }
    const cmd = String(product.rconCommand)
      .replace(/\{steamId\}/g, steamId)
      .replace(/\{userId\}/g, steamId)
      .replace(/\{orderId\}/g, orderId)
      .replace(/\{productId\}/g, product.id)
      .replace(/\{quantity\}/g, "1");
    const result = await sendRconCommand(product.serverId, cmd, Number(product.rconDelayMs ?? 500));
    await db
      .update(shopOrders)
      .set({
        status: result.success ? "delivered" : "failed",
        rconOutput: result.output ?? null,
        errorMessage: result.error ?? null,
        deliveredAt: result.success ? new Date() : null,
        updatedAt: new Date(),
      } as any)
      .where(eq(shopOrders.id, orderId));
    if (!result.success) {
      await refundCredits(
        userId,
        totalCredits,
        `Refund: delivery failed for ${product.name}`,
        orderId
      );
    }
  } catch (err) {
    await db
      .update(shopOrders)
      .set({
        status: "failed",
        errorMessage: err instanceof Error ? err.message : String(err),
        updatedAt: new Date(),
      } as any)
      .where(eq(shopOrders.id, orderId));
    await refundCredits(
      userId,
      totalCredits,
      `Refund: delivery exception for ${product.name}`,
      orderId
    );
  }
}
export async function getUserOrders(userId: string, limit = 30): Promise<any[]> {
  return db
    .select({
      id: shopOrders.id,
      productName: shopProducts.name,
      category: shopProducts.category,
      quantity: shopOrders.quantity,
      totalCredits: shopOrders.totalCredits,
      status: shopOrders.status,
      deliveredAt: shopOrders.deliveredAt,
      createdAt: shopOrders.createdAt,
      serverName: servers.name,
    })
    .from(shopOrders)
    .innerJoin(shopProducts, eq(shopOrders.productId, shopProducts.id))
    .innerJoin(servers, eq(shopOrders.serverId, servers.id))
    .where(eq(shopOrders.userId, userId))
    .orderBy(desc(shopOrders.createdAt))
    .limit(limit);
}