import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { getSocialBonusVotes } from "@/lib/social-bonus";
import { db } from "../../../../packages/db/src/client";
import { users } from "../../../../packages/db/src/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function has(value: unknown): boolean {
  return Boolean(value && String(value).trim());
}

function positiveInt(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

type DiagUser = {
  authenticated: boolean;
  discordBound: boolean;
  telegramBound: boolean;
  discordLinkedFlag: boolean;
  telegramLinkedFlag: boolean;
  activeBonusVotes: number;
};

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;
  const expectedDiscordRedirect = new URL("/api/auth/discord/callback", origin).toString();
  const discordRedirect = String(process.env.DISCORD_REDIRECT_URI ?? "").trim();

  const env = {
    siteUrlConfigured: has(process.env.NEXT_PUBLIC_SITE_URL),
    steamApiKeyConfigured: has(process.env.AUTH_STEAM_API_KEY),

    telegram: {
      bindConfigured: has(process.env.TELEGRAM_BOT_TOKEN),
      loginWidgetConfigured: has(process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || process.env.TELEGRAM_BOT_USERNAME),
      bonusConfigured: has(process.env.TELEGRAM_BOT_TOKEN) && has(process.env.TELEGRAM_CHANNEL_IDS),
      notifyConfigured: has(process.env.TELEGRAM_BOT_TOKEN) && has(process.env.TELEGRAM_CHAT_ID),
      adminNotifyConfigured: has(process.env.ADMIN_TELEGRAM_CHAT_ID),
      bonusVotesPerDay: positiveInt(process.env.SOCIAL_BONUS_TELEGRAM_VOTES, 1),
    },

    discord: {
      bindConfigured: has(process.env.DISCORD_CLIENT_ID) && has(process.env.DISCORD_CLIENT_SECRET),
      redirectConfigured: has(discordRedirect),
      redirectMatchesCurrentOrigin: has(discordRedirect) && discordRedirect === expectedDiscordRedirect,
      bonusConfigured: has(process.env.DISCORD_BOT_TOKEN) && has(process.env.DISCORD_GUILD_IDS),
      webhookConfigured: has(process.env.DISCORD_WEBHOOK_URL),
      inviteConfigured: has(process.env.DISCORD_INVITE_URL),
      bonusVotesPerDay: positiveInt(process.env.SOCIAL_BONUS_DISCORD_VOTES, 1),
    },

    socialBonusCap: positiveInt(process.env.SOCIAL_BONUS_CAP, 2),
  };

  const session = await getCheckedSessionUser();

  let user: DiagUser | null = null;

  if (session) {
    let discordBound = false;
    let telegramBound = false;
    let discordLinkedFlag = false;
    let telegramLinkedFlag = false;
    let activeBonusVotes = 0;

    try {
      const [row] = await db
        .select({
          discordId: users.discordId,
          telegramId: users.telegramId,
          discordLinked: users.discordLinked,
          telegramLinked: users.telegramLinked,
        })
        .from(users)
        .where(eq(users.id, session.id))
        .limit(1);

      discordBound = Boolean(row?.discordId);
      telegramBound = Boolean(row?.telegramId);
      discordLinkedFlag = Boolean(row?.discordLinked);
      telegramLinkedFlag = Boolean(row?.telegramLinked);
    } catch {}

    try {
      activeBonusVotes = Number(await getSocialBonusVotes(session.id)) || 0;
    } catch {
      activeBonusVotes = 0;
    }

    user = {
      authenticated: true,
      discordBound,
      telegramBound,
      discordLinkedFlag,
      telegramLinkedFlag,
      activeBonusVotes,
    };
  }

  return NextResponse.json({
    ok: true,
    checkedAt: new Date().toISOString(),
    baseUrl: origin,
    expectedDiscordRedirect,
    env,
    user,
  });
}