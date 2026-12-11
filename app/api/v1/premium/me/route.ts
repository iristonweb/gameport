import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getActivePremium, TIERS, type TierId } from "@/lib/premium";
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const p = await getActivePremium(user.id);
  const tier = ((p?.premiumTier && p.premiumTier in TIERS ? p.premiumTier : "free") as TierId);
  const cfg = TIERS[tier];
  return NextResponse.json({
    tier,
    title: cfg.title,
    active: !!p?.active,
    expiresAt: p?.premiumExpiresAt ?? null,
    bonusVotes: p?.bonusVotes ?? 0,
    boosters: p?.boosters ?? 0,
    autoVote: !!p?.autoVote,
    slots: p?.active ? cfg.autoVotesPerServer : 0,
    dailyVoteBudget: 1 + (p?.active ? cfg.bonusVotes : 0),
  });
}