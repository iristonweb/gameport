import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getProvider } from "@/lib/payments";
import { db } from "../../../../../packages/db/src/client";
import { payments } from "../../../../../packages/db/src/schema";
export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const provider = getProvider();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const result = await provider.createPayment({
    serverId: "pro-subscription",
    userId: user.id,
    items: [{ productId: "pro-year", quantity: 1, price: 239000, name: "GAMEPORT PRO на год" }],
    returnUrl: `${site}/dashboard/subscriptions?paid=1`,
    failUrl: `${site}/dashboard/subscriptions?paid=0`,
  });
  return NextResponse.json(result);
}