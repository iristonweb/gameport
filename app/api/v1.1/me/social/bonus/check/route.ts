import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { requireRealSteam } from "@/lib/auth/guard";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { socialBonusCap } from "@/lib/social-bonus";
import { db } from "../../../../../../../packages/db/src/client";
import { socialBonusGrants, users } from "../../../../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const Body = z.object({
  provider: z.enum(["discord", "telegram"]),
});
function listEnv(raw?: string): string[] {
  return String(raw ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}
async function isDiscordMember(discordId: string): Promise<{ member: boolean; error?: string }> {
  const botToken = process.env.DISCORD_BOT_TOKEN;
  const guilds = listEnv(process.env.DISCORD_GUILD_IDS);
  if (!botToken || guilds.length === 0) {
    return { member: false, error: "Интеграция временно недоступна. Попробуй позже." };
  }
  for (const guild of guilds) {
    try {
      const res = await fetch(
        `https://discord.com/api/v10/guilds/${encodeURIComponent(guild)}/members/${encodeURIComponent(discordId)}`,
        { headers: { Authorization: "Bot " + botToken } }
      );
      if (res.status === 200) return { member: true };
      if (res.status === 401 || res.status === 403) {
        return { member: false, error: "Интеграция временно недоступна. Попробуй позже." };
      }
    } catch {
      return { member: false, error: "Интеграция временно недоступна. Попробуй позже." };
    }
  }
  return { member: false };
}
async function isTelegramMember(telegramId: string): Promise<{ member: boolean; error?: string }> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const channels = listEnv(process.env.TELEGRAM_CHANNEL_IDS);
  if (!botToken || channels.length === 0) {
    return { member: false, error: "Интеграция временно недоступна. Попробуй позже." };
  }
  for (const channel of channels) {
    try {
      const url = new URL(`https://api.telegram.org/bot${botToken}/getChatMember`);
      url.searchParams.set("chat_id", channel);
      url.searchParams.set("user_id", telegramId);
      const res = await fetch(url);
      const json = (await res.json()) as {
        ok?: boolean;
        result?: { status?: string };
        description?: string;
      };
      const status = String(json.result?.status ?? "");
      if (json.ok && ["creator", "administrator", "member"].includes(status)) {
        return { member: true };
      }
      if (!json.ok && json.description === "chat not found") {
        continue;
      }
    } catch {
      return { member: false, error: "Интеграция временно недоступна. Попробуй позже." };
    }
  }
  return { member: false };
}
export async function POST(req: NextRequest) {
  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("social:bonus:" + sha256(user.id + ":" + ip), 15, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID" }, { status: 400 });
  }
  const provider = parsed.data.provider;
  const [row] = await db
    .select({
      discordId: users.discordId,
      telegramId: users.telegramId,
    })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);
  if (!row) {
    return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  }
  let membership: { member: boolean; error?: string };
  if (provider === "discord") {
    if (!row.discordId) {
      return NextResponse.json({ error: "Интеграция временно недоступна. Попробуй позже." }, { status: 409 });
    }
    membership = await isDiscordMember(String(row.discordId));
  } else {
    if (!row.telegramId) {
      return NextResponse.json({ error: "Интеграция временно недоступна. Попробуй позже." }, { status: 409 });
    }
    membership = await isTelegramMember(String(row.telegramId));
  }
  if (membership.error) {
    return NextResponse.json({ error: membership.error }, { status: 503 });
  }
  if (!membership.member) {
    return NextResponse.json({ ok: false, member: false, error: "NOT_MEMBER" }, { status: 403 });
  }
  const utcDay = new Date().toISOString().slice(0, 10);
  const idempotencyKey = `${user.id}:${provider}:bonus_votes:${utcDay}`;
  const amountEnv =
    provider === "discord"
      ? Number(process.env.SOCIAL_BONUS_DISCORD_VOTES ?? 1)
      : Number(process.env.SOCIAL_BONUS_TELEGRAM_VOTES ?? 1);
  const amount = Number.isFinite(amountEnv) && amountEnv > 0 ? Math.floor(amountEnv) : 1;
  const now = new Date();
  const periodEnd = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  await db
    .insert(socialBonusGrants)
    .values({
      userId: user.id,
      provider,
      rewardType: "bonus_votes",
      amount,
      periodStart: now,
      periodEnd,
      idempotencyKey,
    })
    .onConflictDoNothing({ target: socialBonusGrants.idempotencyKey });
  const active = await db
    .select({
      amount: socialBonusGrants.amount,
      periodEnd: socialBonusGrants.periodEnd,
    })
    .from(socialBonusGrants)
    .where(eq(socialBonusGrants.userId, user.id));
  const sum = active
    .filter((g) => g.periodEnd > now && Number(g.amount ?? 0) > 0)
    .reduce((acc, g) => acc + Number(g.amount ?? 0), 0);
  const cap = socialBonusCap();
  return NextResponse.json({
    ok: true,
    member: true,
    granted: true,
    provider,
    bonusVotesToday: Math.min(sum, cap),
    cap,
  });
}