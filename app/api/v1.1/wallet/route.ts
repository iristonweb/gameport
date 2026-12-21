import { NextResponse } from "next/server";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { getWalletSummary, getTransactions } from "@/lib/wallet";
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { headers } from "next/headers";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  // gp:anon-rate-limit
    const __h = await headers();
    const __ip = __h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? (__h.get("x-real-ip") ?? "unknown");
    if (!(await rateLimit("api:api:v1:1:wallet:" + sha256(__ip), 120, 60000))) {
      return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
    }

  const session = await getCheckedSessionUser();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  try {
    const summary = await getWalletSummary(session.id);
    const history = await getTransactions(session.id, 30, 0);
    return NextResponse.json({ ok: true, summary, history });
  } catch (e) {
    return NextResponse.json({ error: "WALLET_UNAVAILABLE" }, { status: 503 });
  }
}