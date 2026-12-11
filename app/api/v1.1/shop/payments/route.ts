import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { isOwnerOfServer } from "@/lib/claims";
import { db } from "../../../../../packages/db/src/client";
import { payments, paymentItems, products } from "../../../../../packages/db/src/schema";
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const all = await db.select({ p: payments, pi: paymentItems, pr: products })
    .from(payments)
    .leftJoin(paymentItems, eq(payments.id, paymentItems.paymentId))
    .leftJoin(products, eq(paymentItems.productId, products.id));
  const mine = all.filter((r) => r.p.userId === user.id || r.pi?.id);
  return NextResponse.json({ payments: mine.map((r) => ({ ...r.p, productName: r.pr?.name })) });
}