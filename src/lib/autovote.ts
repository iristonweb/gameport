import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { serverBoosts, serverVotes, servers, users } from "../../packages/db/src/schema";
import { TIERS, type TierId } from "./premium";
import { sha256 } from "./security/rate-limit";
export async function runAutoVoteForUser(userId: string): Promise<{ voted: number; skipped: number; slots: number; tier: TierId }> {
  const u = (await db
    .select({
      premiumTier: users.premiumTier,
      premiumExpiresAt: users.premiumExpiresAt,
      autoVote: users.autoVote,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1))[0];
  if (!u || !u.autoVote) return { voted: 0, skipped: 0, slots: 0, tier: "free" };
  const tier: TierId = (u.premiumTier in TIERS ? u.premiumTier : "free") as TierId;
  if (tier === "free") return { voted: 0, skipped: 0, slots: 0, tier };
  if (u.premiumExpiresAt && u.premiumExpiresAt <= new Date()) return { voted: 0, skipped: 0, slots: 0, tier };
  const slots = TIERS[tier].autoVotesPerServer;
  if (slots <= 0) return { voted: 0, skipped: 0, slots, tier };
  const boosts = await db
    .select({ serverId: serverBoosts.serverId })
    .from(serverBoosts)
    .where(and(
      eq(serverBoosts.userId, userId),
      eq(serverBoosts.status, "active"),
      gt(serverBoosts.endsAt, new Date())
    ))
    .limit(slots);
  const votedDay = new Date().toISOString().slice(0, 10);
  const ipHash = sha256("autovote:" + userId);
  let voted = 0;
  let skipped = 0;
  for (const b of boosts) {
    try {
      await db.insert(serverVotes).values({
        serverId: b.serverId,
        userId,
        ipHash,
        votedDay,
      });
      await db.update(servers).set({ votes: sql`COALESCE(${servers.votes}, 0) + 1` }).where(eq(servers.id, b.serverId));
      voted++;
    } catch {
      skipped++;
    }
  }
  return { voted, skipped, slots, tier };
}
export async function runAutoVoteForAll(maxUsers = 100): Promise<{ users: number; voted: number; skipped: number }> {
  const now = new Date();
  const candidates = await db
    .select({
      id: users.id,
      premiumTier: users.premiumTier,
      premiumExpiresAt: users.premiumExpiresAt,
    })
    .from(users)
    .where(and(
      eq(users.autoVote, true),
      sql`${users.premiumTier} <> 'free'`
    ))
    .limit(maxUsers);
  let processed = 0;
  let totalVoted = 0;
  let totalSkipped = 0;
  for (const c of candidates) {
    if (c.premiumExpiresAt && c.premiumExpiresAt <= now) continue;
    const r = await runAutoVoteForUser(c.id);
    processed++;
    totalVoted += r.voted;
    totalSkipped += r.skipped;
  }
  return { users: processed, voted: totalVoted, skipped: totalSkipped };
}