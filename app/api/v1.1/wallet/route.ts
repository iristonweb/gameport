import { NextResponse } from "next/server";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { getWalletSummary, getTransactions } from "@/lib/wallet";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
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