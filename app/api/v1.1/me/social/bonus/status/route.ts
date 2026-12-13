import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { getSocialBonusVotes, socialBonusCap } from "@/lib/social-bonus";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../../../../packages/db/src/client";
import { users } from "../../../../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const session = await getCheckedSessionUser();
  if (!session) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("social:status:" + sha256(session.id + ":" + ip), 120, 60000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const [row] = await db
    .select({
      discordId: users.discordId,
      discordUsername: users.discordUsername,
      telegramId: users.telegramId,
      telegramUsername: users.telegramUsername,
    })
    .from(users)
    .where(eq(users.id, session.id))
    .limit(1);
  if (!row) {
    return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  }
  let activeBonusVotes = 0;
  try {
    activeBonusVotes = await getSocialBonusVotes(session.id);
  } catch {
    activeBonusVotes = 0;
  }
  return NextResponse.json({
    ok: true,
    discordBound: Boolean(row.discordId),
    discordUsername: row.discordUsername ?? null,
    telegramBound: Boolean(row.telegramId),
    telegramUsername: row.telegramUsername ?? null,
    activeBonusVotes,
    cap: socialBonusCap(),
    configured: {
      discord: Boolean(process.env.DISCORD_BOT_TOKEN && process.env.DISCORD_GUILD_IDS),
      telegram: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHANNEL_IDS),
    },
  });
}