: users.id }).from(users).where(and(eq(users.email, newEmail), ne(users.id, session.id))).limit(1);
  if (emailUser) return NextResponse.json({ error: "EMAIL_TAKEN" }, { status: 409 });
  const [emailLocal] = await db.select({ userId: localAccounts.userId }).from(localAccounts).where(and(eq(localAccounts.email, newEmail), ne(localAccounts.userId, session.id))).limit(1);
  if (emailLocal) return NextResponse.json({ error: "EMAIL_TAKEN" }, { status: 409 });
  await db.update(users).set({ email: newEmail, emailVerified: null }).where(eq(users.id, session.id));
  await db.update(localAccounts).set({ email: newEmail, emailVerifiedAt: null }).where(eq(localAccounts.userId, session.id));
  await clearSessionCookie();
  return NextResponse.json({ ok: true, reloginRequired: true });
}

--- FILE: app/api/v1.1/me/password/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { clearSessionCookie } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../../packages/db/src/client";
import { localAccounts, users } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
const Body = z
  .object({
    currentPassword: z.string().min(1).max(72),
    newPassword: z.string().min(8).max(72),
    confirmPassword: z.string().min(8).max(72),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { message: "PARITY_MISMATCH" });
export async function POST(req: NextRequest) {
  const session = await getCheckedSessionUser();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("me:password:"[REDACTED]":" + ip), 8, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message;
    return NextResponse.json({ error: msg === "PARITY_MISMATCH" ? "PASSWORD_MISMATCH" : "INVALID" }, { status: 400 });
  }
  const { currentPassword, newPassword } = parsed.data;
  const [local] = await db.select().from(localAccounts).where(eq(localAccounts.userId, session.id)).limit(1);
  if (!local) return NextResponse.json({ error: "LOCAL_ACCOUNT_REQUIRED" }, { status: 403 });
  if (!verifyPassword(currentPassword, local.passwordHash)) {
    return NextResponse.json({ error: "INVALID_CURRENT_PASSWORD" }, { status: 401 });
  }
  const now = new Date();
  await db.update(localAccounts).set({ passwordHash: hashPassword(newPassword) }).where(eq(localAccounts.userId, session.id));
  await db.update(users).set({ passwordChangedAt: now }).where(eq(users.id, session.id));
  await clearSessionCookie();
  return NextResponse.json({ ok: true, reloginRequired: true });
}

--- FILE: app/api/v1.1/me/route.ts ---
﻿import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { setSessionCookie } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../packages/db/src/client";
import { localAccounts, users } from "../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const PatchBody = z.object({
  name: z.string().trim().min(2).max(32),
});
async function getProfilePayload(userId: string) {
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const [l] = await db.select().from(localAccounts).where(eq(localAccounts.userId, userId)).limit(1);
  return { u, l };
}
export async function GET() {
  const session = await getCheckedSessionUser();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { u, l } = await getProfilePayload(session.id);
  if (!u) return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  return NextResponse.json({
    id: u.id,
    steamId: u.steamId,
    steamBound: !!u.steamId && !String(u.steamId).startsWith("local:"),
    name: u.name ?? session.name,
    avatar: u.image ?? session.avatar,
    email: l?.email ?? u.email ?? null,
    username: l?.username ?? null,
    
    isPro: Boolean(u.isPro),
    
    
    
    
    autoVote: u.autoVote,
  });
}
export async function PATCH(req: NextRequest) {
  const session = await getCheckedSessionUser();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("me:patch:" + sha256(session.id + ":" + ip), 30, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const parsed = PatchBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_NAME" }, { status: 400 });
  const name = parsed.data.name;
  await db.update(users).set({ name }).where(eq(users.id, session.id));
  const [u] = await db
    .select({
      id: users.id,
      steamId: users.steamId,
      name: users.name,
      image: users.image,
      isPro: users.isPro,
    })
    .from(users)
    .where(eq(users.id, session.id))
    .limit(1);
  if (!u) return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  await setSessionCookie({
    id: u.id,
    steamId: u.steamId ?? session.steamId,
    name: u.name ?? name,
    avatar: u.image ?? null,
    isPro: Boolean(u.isPro),
  });
  return NextResponse.json({ ok: true, name: u.name ?? name });
}

--- FILE: app/api/v1.1/me/social/bonus/check/route.ts ---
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

--- FILE: app/api/v1.1/me/social/bonus/status/route.ts ---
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

--- FILE: app/api/v1.1/me/social/discord/start/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const BACK = "/dashboard/profile";
export async function GET(req: NextRequest) {
  const session = await getCheckedSessionUser();
  if (!session) {
    return NextResponse.redirect(new URL("/login?next=" + encodeURIComponent(BACK), req.url));
  }
  const clientId = process.env.DISCORD_CLIENT_ID;
  const redirectUri = process.env.DISCORD_REDIRECT_URI;
  if (!clientId || !redirectUri) {
    return NextResponse.redirect(new URL(BACK + "?error=social_config", req.url));
  }
  const state = randomBytes(24).toString("hex");
  const url = new URL("https://discord.com/oauth2/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", "identify");
  url.searchParams.set("state", state);
  const res = NextResponse.redirect(url);
  res.cookies.set("gp_discord_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/",
  });
  return res;
}

--- FILE: app/api/v1.1/pro/subscribe/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { getProvider } from "@/lib/payments";
import { TIERS, productId, priceFor, type TierId, type Period } from "@/lib/premium";
const Body = z.object({
  tier: z.enum(["premium", "pro", "max"]),
  period: z.enum(["month", "year"]).default("month"),
});
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("premium:" + sha256(ip), 10, 60000))) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const body = Body.safeParse(await req.json().catch(() => ({})));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const tier = body.data.tier as TierId;
  const period = body.data.period as Period;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const result = await getProvider().createPayment({
    serverId: null,
    userId: user.id,
    items: [{ productId: productId(tier, period), quantity: 1, price: priceFor(tier, period), name: TIERS[tier].title + " " + period }],
    returnUrl: site + "/dashboard/subscriptions?paid=1",
    failUrl: site + "/dashboard/subscriptions?paid=0",
  });
  return NextResponse.json(result);
}

--- FILE: app/api/v1.1/referrals/me/route.ts ---
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../../packages/db/src/client";
import { referrals } from "../../../../../packages/db/src/schema";
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const refs = await db.select().from(referrals).where(eq(referrals.referrerId, user.id));
  const code = refs[0]?.code ?? `GP${user.id.slice(-8).toUpperCase()}`;
  return NextResponse.json({ code, count: refs.length });
}

--- FILE: app/api/v1.1/search/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "../../../../packages/db/src/client";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Srv = {
  id: string; name: string; address: string; port: number;
  game_name: string | null; game_cover: string | null;
  players: number; max_players: number; status: string;
  map: string | null; ping: number | null; votes: number; vip: boolean; suspect: boolean;
};

export async function GET(req: NextRequest) {
  const reqIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("api:v1.1:search:" + sha256(reqIp), 120, 60000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 64);
  if (q.length < 2) return NextResponse.json({ games: [], servers: [] });
  const like = `%${q}%`;
  try {
    const gr = await db.execute(sql`
      SELECT game_id AS id, slug, name, cover_image, server_count, total_players
      FROM game_catalog_cache
      WHERE name ILIKE ${like} OR slug ILIKE ${like}
      ORDER BY server_count DESC, total_players DESC
      LIMIT 6
    `);
    const games = (((gr as any).rows ?? gr) as any[]).map((r) => ({
      id: String(r.id), slug: String(r.slug), name: String(r.name),
      cover: r.cover_image ?? null,
      server_count: Number(r.server_count ?? 0), total_players: Number(r.total_players ?? 0),
    }));

    const sr = await db.execute(sql`
      SELECT payload FROM server_catalog_cache
      WHERE payload->>'name' ILIKE ${like}
         OR payload->>'address' ILIKE ${like}
         OR payload->>'game_name' ILIKE ${like}
      ORDER BY rank ASC LIMIT 8
    `);
    const servers: Srv[] = (((sr as any).rows ?? sr) as any[]).map((r) => {
      const p = r.payload ?? {};
      return {
        id: String(p.id ?? ""), name: String(p.name ?? "Сервер"),
        address: String(p.address ?? ""), port: Number(p.port ?? 0),
        game_name: p.game_name ?? null, game_cover: p.game_cover ?? null,
        players: Number(p.current_players ?? 0), max_players: Number(p.max_players ?? 0),
        status: String(p.status ?? "offline"), map: p.map ?? null,
        ping: p.ping_ms == null ? null : Number(p.ping_ms),
        votes: Number(p.votes ?? 0), vip: p.is_vip === true, suspect: p.players_suspect === true,
      };
    }).filter((s) => s.id);

    if (servers.length < 8) {
      const have = new Set(servers.map((s) => s.id));
      const lr = await db.execute(sql`
        SELECT s.id, s.name, s.address, s.port, s.current_players, s.max_players,
               s.status, s.map, s.ping_ms, s.votes, s.is_vip, s.players_suspect,
               g.name AS game_name, g.cover_image AS game_cover
        FROM servers s LEFT JOIN games g ON g.id = s.game_id
        WHERE (s.name ILIKE ${like} OR s.address ILIKE ${like} OR g.name ILIKE ${like})
          AND s.status = 'online'
        ORDER BY CASE WHEN s.players_suspect THEN 1 ELSE 0 END, s.current_players DESC
        LIMIT 16
      `);
      for (const r of (((lr as any).rows ?? lr) as any[])) {
        const id = String(r.id);
        if (have.has(id)) continue;
        have.add(id);
        servers.push({
          id, name: String(r.name ?? "Сервер"),
          address: String(r.address ?? ""), port: Number(r.port ?? 0),
          game_name: r.game_name ?? null, game_cover: r.game_cover ?? null,
          players: Number(r.current_players ?? 0), max_players: Number(r.max_players ?? 0),
          status: String(r.status ?? "offline"), map: r.map ?? null,
          ping: r.ping_ms == null ? null : Number(r.ping_ms),
          votes: Number(r.votes ?? 0), vip: r.is_vip === true, suspect: r.players_suspect === true,
        });
        if (servers.length >= 8) break;
      }
    }

    return NextResponse.json({ games, servers }, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" } });
  } catch {
    return NextResponse.json({ games: [], servers: [], error: "SEARCH_UNAVAILABLE" }, { status: 200 });
  }
}

--- FILE: app/api/v1.1/server/add/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { notify } from "@/lib/notify";
import { db } from "../../../../../packages/db/src/client";
import { games, servers, serverModeration } from "../../../../../packages/db/src/schema";
const Body = z.object({
  gameId: z.uuid(),
  name: z.string().min(3).max(120),
  address: z.string().min(3).max(253).regex(/^[a-zA-Z0-9.-]+$|^\d{1,3}(\.\d{1,3}){3}$/, "Invalid host or IP"),
  port: z.number().int().min(1).max(65535),
});
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("add-server:" + sha256(user.id + ":" + ip), 5, 3600000))) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID", issues: body.error.issues }, { status: 400 });
  const address = body.data.address.trim().toLowerCase();
  const game = await db.select({ id: games.id }).from(games).where(eq(games.id, body.data.gameId)).limit(1);
  if (!game[0]) return NextResponse.json({ error: "GAME_NOT_FOUND" }, { status: 400 });
  const existing = await db.select({ id: servers.id }).from(servers).where(and(eq(servers.address, address), eq(servers.port, body.data.port))).limit(1);
  if (existing[0]) return NextResponse.json({ ok: true, existing: true, serverId: existing[0].id });
  const values: Record<string, unknown> = {
    gameId: body.data.gameId, name: body.data.name.trim(), address, port: body.data.port,
    status: "offline", currentPlayers: 0, maxPlayers: 0, votes: 0, isVip: false, tags: [], pingMs: null, queryPort: null, map: null, gameMode: null,
  };
  try {
    const rows = await db.insert(servers).values(values as any).returning();
    const row = rows[0];
    if (!row) return NextResponse.json({ error: "INSERT_FAILED" }, { status: 500 });
    await notify("🆕 Новый сервер на модерации: " + body.data.name + " (" + address + ":" + body.data.port + ")");
    try { await db.insert(serverModeration).values({ serverId: row.id, submitterId: user.id, status: 'pending' }); } catch {}
    return NextResponse.json({ ok: true, existing: false, serverId: row.id, moderation: 'pending' });
  } catch (e) {
    const again = await db.select({ id: servers.id }).from(servers).where(and(eq(servers.address, address), eq(servers.port, body.data.port))).limit(1);
    if (again[0]) return NextResponse.json({ ok: true, existing: true, serverId: again[0].id });
    console.error("[add-server]", e);
    return NextResponse.json({ error: "ADD_FAILED" }, { status: 500 });
  }
}

--- FILE: app/api/v1.1/server/apikeys/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { isOwnerOfServer } from "@/lib/claims";
import { createKey, listKeys, revokeKey } from "@/lib/apikeys";
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { headers } from "next/headers";
export const dynamic = "force-dynamic";
const Create = z.object({ serverId: z.uuid(), label: z.string().min(1).max(64).default("default") });
const Revoke = z.object({ id: z.uuid() });
export async function GET() {
  // gp:anon-rate-limit
    const __h = await headers();
    const __ip = __h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? (__h.get("x-real-ip") ?? "unknown");
    if (!(await rateLimit("api:api:v1:1:server:apikeys:" + sha256(__ip), 120, 60000))) {
      return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
    }

  const user = await getSessionUser(); if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  return NextResponse.json({ keys: await listKeys(user.id) });
}
export async function POST(req: NextRequest) {
  const user = await getSessionUser(); if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = Create.safeParse(await req.json().catch(() => null)); if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  if (!(await isOwnerOfServer(user.id, body.data.serverId))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const { plaintext, prefix } = await createKey(body.data.serverId, user.id, body.data.label);
  return NextResponse.json({ prefix, plaintext, warn: "Сохраните ключ - он больше не будет показан." });
}
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser(); if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = Revoke.safeParse(await req.json().catch(() => null)); if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  await revokeKey(body.data.id, user.id);
  return NextResponse.json({ ok: true });
}

--- FILE: app/api/v1.1/server/badge/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { db } from "../../../../../packages/db/src/client";
import { servers } from "../../../../../packages/db/src/schema";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
const Query = z.object({
  addr: z.string().regex(/^[a-zA-Z0-9.\-]+:\d{1,5}$/).optional(),
  id: z.uuid().optional(),
}).refine((d) => d.addr || d.id, "addr or id required");
function esc(s: string) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit(`api:badge:${sha256(ip)}`, 120, 60_000))) return new NextResponse("rate limited", { status: 429 });
  const parsed = Query.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return new NextResponse("invalid query", { status: 400 });
  try {
    const { addr, id } = parsed.data;
    let row;
    if (id) {
      row = (await db.select().from(servers).where(eq(servers.id, id)).limit(1))[0];
    } else {
      const i = addr!.lastIndexOf(":");
      const host = addr!.slice(0, i);
      const port = Number(addr!.slice(i + 1));
      row = (await db.select().from(servers).where(and(eq(servers.address, host), eq(servers.port, port))).limit(1))[0];
    }
    const online = row?.status === "online";
    const label = row ? `${row.currentPlayers ?? 0}/${row.maxPlayers ?? 0}` : "n/a";
    const dot = online ? "#FF6A00" : "#9A9186";
    const status = online ? "ONLINE" : "OFFLINE";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="190" height="30" role="img" aria-label="GAMEPORT server status">
  <rect width="190" height="30" rx="6" fill="#0A0A0B"/>
  <circle cx="16" cy="15" r="5" fill="${dot}"/>
  <text x="30" y="19" font-family="monospace" font-size="11" fill="#F5F6F7" font-weight="bold">GAMEPORT</text>
  <text x="104" y="19" font-family="monospace" font-size="11" fill="${dot}">${status}</text>
  <text x="158" y="19" font-family="monospace" font-size="11" fill="#F5F6F7">${esc(label)}</text>
</svg>`;
    return new NextResponse(svg, { headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=60" } });
  } catch {
    return new NextResponse("db unavailable", { status: 503 });
  }
}

--- FILE: app/api/v1.1/server/boost/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRealSteam } from "@/lib/auth/guard";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { activateBooster } from "@/lib/boosts";
import { notify } from "@/lib/notify";
export const runtime = "nodejs";
const Body = z.object({ serverId: z.uuid() });
export async function POST(req: NextRequest) {
  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("boost:" + sha256(user.id + ":" + ip), 10, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const r = await activateBooster(user.id, body.data.serverId);
  if (!r.ok) return NextResponse.json({ error: r.error ?? "BOOST_FAILED" }, { status: 400 });
  await notify("Буст активирован: сервер " + body.data.serverId + " до " + (r.endsAt ?? ""));
  return NextResponse.json({ ok: true, endsAt: r.endsAt });
}

--- FILE: app/api/v1.1/server/boosts/route.ts ---
import { NextResponse } from "next/server";
import { and, desc, eq, gt } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../../packages/db/src/client";
import { serverBoosts, servers } from "../../../../../packages/db/src/schema";
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { headers } from "next/headers";
export const dynamic = "force-dynamic";
export async function GET() {
  // gp:anon-rate-limit
    const __h = await headers();
    const __ip = __h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? (__h.get("x-real-ip") ?? "unknown");
    if (!(await rateLimit("api:api:v1:1:server:boosts:" + sha256(__ip), 120, 60000))) {
      return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
    }

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const rows = await db
    .select({
      serverId: serverBoosts.serverId,
      endsAt: serverBoosts.endsAt,
      name: servers.name,
    })
    .from(serverBoosts)
    .leftJoin(servers, eq(serverBoosts.serverId, servers.id))
    .where(and(
      eq(serverBoosts.userId, user.id),
      eq(serverBoosts.status, "active"),
      gt(serverBoosts.endsAt, new Date())
    ))
    .orderBy(desc(serverBoosts.endsAt))
    .limit(100);
  return NextResponse.json({
    boosts: rows.map((r) => ({
      serverId: r.serverId,
      endsAt: r.endsAt.toISOString(),
      name: r.name ?? "Сервер",
    })),
  });
}

--- FILE: app/api/v1.1/server/catalog/route.ts ---
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "../../../../../packages/db/src/client";
import { loadCatalog } from "@/lib/catalog";
import { sanitizeCatalogResponseRows } from "@/lib/catalog-sanitize";
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { headers } from "next/headers";
import { guardPublicRead } from "@/lib/api-guard";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const EDGE = "public, s-maxage=60, stale-while-revalidate=300";
type Payload = Record<string, unknown>;
function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
function str(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v);
  return s.length > 0 ? s : null;
}
// Явный маппинг jsonb-payload в контракт, который ждёт клиент /servers.
// Не зависим от внутренностей sanitizeCatalogResponseRows.
function mapPayload(p: Payload) {
  const status = str(p.status) ?? "offline";
  return {
    id: str(p.id),
    name: str(p.name) ?? "Без названия",
    game: str(p.game_name) ?? "",
    address: str(p.address) ?? "",
    port: num(p.port),
    players: num(p.current_players),
    maxPlayers: num(p.max_players),
    map: str(p.map),
    mode: str(p.game_mode),
    votes: num(p.votes),
    online: status === "online",
    vip: p.is_vip === true || p.is_vip === "true",
    wipe: str(p.next_wipe_date),
    ping: p.ping_ms == null ? null : num(p.ping_ms),
    logo: str(p.logo),
    banner: str(p.banner),
    activity_score: num(p.activity_score),
    rating: num(p.activity_score),
    // сырые алиасы на случай старых клиентов
    current_players: num(p.current_players),
    max_players: num(p.max_players),
    is_vip: p.is_vip === true || p.is_vip === "true", suspect: p.players_suspect === true || p.players_suspect === "true",
    status,
    game_name: str(p.game_name),
    game_cover: str(p.game_cover),
  };
}
export async function GET() {
  // gp:public-read-guard
  const __guard = await guardPublicRead("v1.1:server:catalog");
  if (!__guard.ok) return __guard.response;

  try {
    const res = await db.execute(sql`
      SELECT payload FROM server_catalog_cache ORDER BY rank ASC LIMIT 2000
    `);
    const rows = (res as unknown as { rows?: Array<{ payload?: unknown }> }).rows ?? [];
    if (Array.isArray(rows) && rows.length > 0) {
      const servers = rows
        .map((r) => r.payload)
        .filter((p): p is Payload => !!p && typeof p === "object")
        .map(mapPayload);
      return NextResponse.json(
        { servers, tier: 1, error: null },
        { headers: { "cache-control": EDGE } }
      );
    }
  } catch {
    // fall through to live
  }
  const { rows, tier, error } = await loadCatalog(500);
  const servers = sanitizeCatalogResponseRows(rows as unknown);
  return NextResponse.json(
    { servers, tier, error },
    { headers: { "cache-control": error ? "no-store" : EDGE } }
  );
}

--- FILE: app/api/v1.1/server/claim/check/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRealSteam } from "@/lib/auth/guard";
import { verifyChallenge } from "@/lib/claims";
export const runtime = "nodejs";
const Body = z.object({ serverId: z.uuid() });
export async function POST(req: NextRequest) {
  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const ok = await verifyChallenge(body.data.serverId, user.id);
  return NextResponse.json({ verified: ok });
}

--- FILE: app/api/v1.1/server/claim/start/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { requireRealSteam } from "@/lib/auth/guard";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { createClaim } from "@/lib/claims";
import { db } from "../../../../../../packages/db/src/client";
import { servers } from "../../../../../../packages/db/src/schema";
export const runtime = "nodejs";
const Body = z.object({ serverId: z.uuid() });
export async function POST(req: NextRequest) {
  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("claim:" + sha256(ip), 10, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const srv = (await db.select().from(servers).where(eq(servers.id, body.data.serverId)).limit(1))[0];
  if (!srv) return NextResponse.json({ error: "SERVER_NOT_FOUND" }, { status: 404 });
  const { challenge, claimId } = await createClaim(body.data.serverId, user.id);
  return NextResponse.json({
    claimId,
    challenge,
    instruction: "Добавьте токен " + challenge + " в hostname или описание сервера.",
  });
}

--- FILE: app/api/v1.1/server/claims/route.ts ---
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { requireRealSteam } from "@/lib/auth/guard";
import { db } from "../../../../../packages/db/src/client";
import { serverClaims } from "../../../../../packages/db/src/schema";
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { headers } from "next/headers";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET() {
  // gp:anon-rate-limit
    const __h = await headers();
    const __ip = __h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? (__h.get("x-real-ip") ?? "unknown");
    if (!(await rateLimit("api:api:v1:1:server:claims:" + sha256(__ip), 120, 60000))) {
      return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
    }

  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const rows = await db.select().from(serverClaims).where(eq(serverClaims.userId, user.id));
  return NextResponse.json({ claims: rows });
}

--- FILE: app/api/v1.1/server/media/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { requireRealSteam } from "@/lib/auth/guard";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../../packages/db/src/client";
import { projects, serverClaims, servers, users } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
const Img = z
  .string()
  .max(400000)
  .refine((v) => v.startsWith("https://") || v.startsWith("data:image/"), "BAD_IMAGE");
const Body = z.object({
  serverId: z.string().uuid(),
  logo: Img.optional(),
  banner: Img.optional(),
});
export async function POST(req: NextRequest) {
  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("server:media:" + sha256(user.id + ":" + ip), 30, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const { serverId, logo, banner } = parsed.data;
  if (logo === undefined && banner === undefined) return NextResponse.json({ error: "NOTHING_TO_SET" }, { status: 400 });
  const [srv] = await db.select().from(servers).where(eq(servers.id, serverId)).limit(1);
  if (!srv) return NextResponse.json({ error: "SERVER_NOT_FOUND" }, { status: 404 });
  let allowed = false;
  const [me] = await db.select({ role: users.role }).from(users).where(eq(users.id, user.id)).limit(1);
  if (me?.role === "admin") allowed = true;
  if (!allowed && srv.projectId) {
    const [p] = await db.select({ ownerId: projects.ownerId }).from(projects).where(eq(projects.id, srv.projectId)).limit(1);
    if (p?.ownerId === user.id) allowed = true;
  }
  if (!allowed) {
    const [c] = await db
      .select({ id: serverClaims.id })
      .from(serverClaims)
      .where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.userId, user.id), eq(serverClaims.status, "verified")))
      .limit(1);
    if (c) allowed = true;
  }
  if (!allowed) return NextResponse.json({ error: "OWNER_REQUIRED" }, { status: 403 });
  const patch: { logo?: string; banner?: string } = {};
  if (logo !== undefined) patch.logo = logo;
  if (banner !== undefined) patch.banner = banner;
  await db.update(servers).set(patch).where(eq(servers.id, serverId));
  return NextResponse.json({ ok: true });
}

--- FILE: app/api/v1.1/server/mine/route.ts ---
import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../../packages/db/src/client";
import { servers, serverClaims } from "../../../../../packages/db/src/schema";
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { headers } from "next/headers";
export const dynamic = "force-dynamic";
export async function GET() {
  // gp:anon-rate-limit
    const __h = await headers();
    const __ip = __h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? (__h.get("x-real-ip") ?? "unknown");
    if (!(await rateLimit("api:api:v1:1:server:mine:" + sha256(__ip), 120, 60000))) {
      return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
    }

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const claims = await db.select({ serverId: serverClaims.serverId }).from(serverClaims).where(eq(serverClaims.userId, user.id));
  const ids = claims.map((c) => c.serverId);
  if (ids.length === 0) return NextResponse.json({ servers: [] });
  const rows = await db.select({ id: servers.id, name: servers.name, address: servers.address, port: servers.port }).from(servers).where(inArray(servers.id, ids));
  return NextResponse.json({ servers: rows });
}

--- FILE: app/api/v1.1/server/status/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { db } from "../../../../../packages/db/src/client";
import { servers, games } from "../../../../../packages/db/src/schema";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
const Query = z.object({
  addr: z.string().regex(/^[a-zA-Z0-9.\-]+:\d{1,5}$/).optional(),
  id: z.uuid().optional(),
}).refine((d) => d.addr || d.id, "addr or id required");
async function lookup(addr?: string, id?: string) {
  const base = db.select({ s: servers, g: games }).from(servers).leftJoin(games, eq(servers.gameId, games.id));
  if (id) return (await base.where(eq(servers.id, id)).limit(1))[0] ?? null;
  const i = addr!.lastIndexOf(":");
  const host = addr!.slice(0, i); const port = Number(addr!.slice(i + 1));
  return (await base.where(and(eq(servers.address, host), eq(servers.port, port))).limit(1))[0] ?? null;
}
export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit(`api:status:${sha256(ip)}`, 60, 60_000))) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const parsed = Query.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_QUERY", issues: parsed.error.issues }, { status: 400 });
  try {
    const row = await lookup(parsed.data.addr, parsed.data.id);
    if (!row) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    const { s, g } = row;
    return NextResponse.json({
      name: s.name, game: g?.name ?? null, address: s.address, port: s.port,
      online: s.status === "online", players: s.currentPlayers ?? 0, maxPlayers: s.maxPlayers ?? 0,
      map: s.map, pingMs: s.pingMs, votes: s.votes ?? 0, updatedAt: s.updatedAt,
    });
  } catch {
    return NextResponse.json({ error: "DB_UNAVAILABLE" }, { status: 503 });
  }
}

--- FILE: app/api/v1.1/wallet/route.ts ---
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

--- FILE: app/api/v1/me/role/route.ts ---
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
import { db } from "../../../../../packages/db/src/client";
import { users } from "../../../../../packages/db/src/schema";
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ role: "guest" }, { status: 401 });
  if (await resolveAdmin(user)) return NextResponse.json({ role: "admin" });
  const [row] = await db.select({ role: users.role }).from(users).where(eq(users.id, user.id)).limit(1);
  return NextResponse.json({ role: row?.role ?? "user" });
}

--- FILE: app/api/v1/premium/autovote/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { requireRealSteam } from "@/lib/auth/guard";
import { getActivePremium } from "@/lib/premium";
import { db } from "../../../../../packages/db/src/client";
import { users } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
const Body = z.object({ enabled: z.boolean() });
export async function PATCH(req: NextRequest) {
  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const prem = await getActivePremium(user.id);
  if (body.data.enabled) {
    if (!prem || !prem.active) {
      return NextResponse.json({ error: "PREMIUM_REQUIRED" }, { status: 403 });
    }
  }
  await db.update(users).set({ autoVote: body.data.enabled }).where(eq(users.id, user.id));
  return NextResponse.json({ ok: true, autoVote: body.data.enabled });
}

--- FILE: app/api/v1/premium/autovote/run/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { runAutoVoteForUser } from "@/lib/autovote";
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("autovote-run:" + sha256(user.id + ":" + ip), 5, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const r = await runAutoVoteForUser(user.id);
  return NextResponse.json(r);
}

--- FILE: app/api/v1/premium/me/route.ts ---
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

--- FILE: app/api/v1/server/[id]/reviews/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../../../packages/db/src/client";
import { reviews, users } from "../../../../../../packages/db/src/schema";
const Body = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().max(1000).optional() });
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const { id } = await params;
  const existing = await db.select().from(reviews).where(eq(reviews.serverId, id)).limit(1);
  if (existing.some((r) => r.userId === user.id)) return NextResponse.json({ error: "ALREADY_REVIEWED" }, { status: 409 });
  const [r] = await db.insert(reviews).values({ serverId: id, userId: user.id, rating: body.data.rating, comment: body.data.comment }).returning();
  const [u] = await db.select({ name: users.name }).from(users).where(eq(users.id, user.id)).limit(1);
  return NextResponse.json({ ok: true, review: { ...r, userName: u?.name ?? "Аноним" } });
}

--- FILE: app/api/v1/server/vote/route.ts ---
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, count, eq, sql } from "drizzle-orm";
import { requireRealSteam } from "@/lib/auth/guard";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { isOwnerOfServer } from "@/lib/claims";
import { getEffectiveBonusVotes } from "@/lib/vote-budget";
import { executeVote } from "@/lib/vote-engine";
import { db } from "../../../../../packages/db/src/client";
import { servers, serverVotes } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
const Body = z.object({ serverId: z.string().uuid() });
export async function POST(req: NextRequest) {
  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("vote:" + sha256(ip), 5, 60_000))) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const { serverId } = parsed.data;
  if (await isOwnerOfServer(user.id, serverId)) return NextResponse.json({ error: "SELF_VOTE" }, { status: 403 });
  const [srv] = await db.select({ id: servers.id, votes: servers.votes }).from(servers).where(eq(servers.id, serverId)).limit(1);
  if (!srv) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const votedDay = new Date().toISOString().slice(0, 10);
  const ipHash = sha256(ip);
  const budget = 1 + (await getEffectiveBonusVotes(user.id));
  const [byUser] = await db.select({ c: count() }).from(serverVotes).where(and(eq(serverVotes.userId, user.id), eq(serverVotes.votedDay, votedDay)));
  const [byIp] = await db.select({ c: count() }).from(serverVotes).where(and(eq(serverVotes.ipHash, ipHash), eq(serverVotes.votedDay, votedDay)));
  const used = Math.max(byUser?.c ?? 0, byIp?.c ?? 0);
  if (used >= budget) return NextResponse.json({ error: "DAILY_LIMIT", budget, used }, { status: 429 });
  try {
    await db.insert(serverVotes).values({ serverId, userId: user.id, ipHash, votedDay });
  } catch {
    return NextResponse.json({ error: "ALREADY_VOTED_TODAY" }, { status: 409 });
  }
  await db.update(servers).set({ votes: sql`COALESCE(${servers.votes}, 0) + 1` }).where(eq(servers.id, serverId));
  let creditsEarned = 0; let balance = 0; let rewardError: string | null = null; let cooldownRemainingMs = 0;
  try {
    const vr = await executeVote(user.id, serverId, "manual");
    if (vr.ok) { creditsEarned = vr.creditsEarned; balance = vr.newBalance; } else { rewardError = vr.error ?? "REWARD_SKIPPED"; cooldownRemainingMs = vr.cooldownRemainingMs ?? 0; }
  } catch (e) { console.error("[vote] credit grant failed", e instanceof Error ? e.message : e); }
  return NextResponse.json({ ok: true, votes: (srv.votes ?? 0) + 1, budget, used: used + 1, creditsEarned, balance, rewardError, cooldownRemainingMs });
}

--- FILE: drizzle.config.ts ---
import { defineConfig } from 'drizzle-kit';
import { config } from 'dotenv';
config({ path: '.env.local' });
config({ path: '.env' });
export default defineConfig({
  schema: './packages/db/src/schema/index.ts',
  out: './packages/db/migrations',
  dialect: 'postgresql',
  dbCredentials: { url: (process.env.DIRECT_URL ?? process.env.DATABASE_URL)! },
  strict: true,
  verbose: true,
});

--- FILE: next.config.ts ---
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "cdn.cloudflare.steamstatic.com" },
      { p