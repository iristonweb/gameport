import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { getProvider } from "@/lib/payments";

const Body = z.object({ plan: z.enum(["month", "year"]).default("month") });
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("pro:" + sha256(ip), 10, 60000))) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const body = Body.safeParse(await req.json().catch(() => ({})));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const year = body.data.plan === "year";
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const result = await getProvider().createPayment({
    serverId: null, userId: user.id,
    items: [{ productId: year ? "pro-year" : "pro-month", quantity: 1, price: year ? 239000 : 29900, name: year ? "GAMEPORT PRO год" : "GAMEPORT PRO месяц" }],
    returnUrl: site + "/dashboard/subscriptions?paid=1", failUrl: site + "/dashboard/subscriptions?paid=0",
  });
  return NextResponse.json(result);
}