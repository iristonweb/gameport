import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { db } from "../../../../../packages/db/src/client";
import { users } from "../../../../../packages/db/src/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function headerValue(req: NextRequest, names: string[]): string {
  for (const name of names) {
    const v = req.headers.get(name);
    if (v && v.trim()) return v.trim();
  }

  const auth = req.headers.get("authorization") ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }

  return "";
}

async function isAdminUserId(userId: string): Promise<boolean> {
  try {
    const [row] = await db
      .select({ role: users.role })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    return Boolean(row && (row.role === "admin" || row.role === "owner"));
  } catch {
    return false;
  }
}

async function authorize(req: NextRequest): Promise<{ ok: boolean; via: string; status: number; reason?: string }> {
  const session = await getCheckedSessionUser();

  if (session) {
    const admin = await isAdminUserId(session.id);
    if (admin) return { ok: true, via: "admin-session", status: 200 };
  }

  const gpSecret = (process.env.GP_DIAG_SECRET ?? "").trim();
  const providedGp = headerValue(req, ["x-gp-diag"]);
  if (gpSecret.length >= 16 && providedGp === gpSecret) {
    return { ok: true, via: "gp-diag-secret", status: 200 };
  }

  const diagSecret = (process.env.DIAG_SECRET ?? "").trim();
  const providedDiag = headerValue(req, ["x-diag-secret"]);
  if (diagSecret.length >= 16 && providedDiag === diagSecret) {
    return { ok: true, via: "diag-secret", status: 200 };
  }

  return {
    ok: false,
    via: "",
    status: session ? 403 : 401,
    reason: session ? "NOT_ADMIN" : "NO_SESSION_OR_SECRET",
  };
}

type TelegramChat = {
  id?: number | string;
  type?: string;
  title?: string;
  username?: string;
  first_name?: string;
  last_name?: string;
};

type TelegramUpdate = Record<string, unknown>;

function extractChat(update: TelegramUpdate): TelegramChat | null {
  const keys = [
    "message",
    "edited_message",
    "channel_post",
    "edited_channel_post",
    "my_chat_member",
    "chat_member",
  ];

  for (const key of keys) {
    const obj = update[key];
    if (!obj || typeof obj !== "object") continue;

    const o = obj as Record<string, unknown>;
    const chat = o.chat;
    if (chat && typeof chat === "object") return chat as TelegramChat;

    const msg = o.message;
    if (msg && typeof msg === "object") {
      const m = msg as Record<string, unknown>;
      const mChat = m.chat;
      if (mChat && typeof mChat === "object") return mChat as TelegramChat;
    }
  }

  return null;
}

export async function GET(req: NextRequest) {
  const auth = await authorize(req);
  if (!auth.ok) {
    return NextResponse.json(
      { error: "FORBIDDEN", reason: auth.reason },
      { status: auth.status }
    );
  }

  const token = (process.env.TELEGRAM_BOT_TOKEN ?? "").trim();

  if (!token) {
    return NextResponse.json({
      ok: true,
      via: auth.via,
      tokenConfigured: false,
      tokenValid: false,
      error: "TELEGRAM_BOT_TOKEN_MISSING",
    });
  }

  const call = async (path: string) => {
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/${path}`, {
        cache: "no-store",
      });
      const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      return { status: res.status, json };
    } catch (e) {
      return {
        status: 0,
        json: {
          ok: false,
          description: e instanceof Error ? e.message : "FETCH_FAILED",
        },
      };
    }
  };

  const meResp = await call("getMe");
  const me = meResp.json as {
    ok?: boolean;
    result?: { id?: number; username?: string; first_name?: string };
    description?: string;
    error_code?: number;
  } | null;

  if (!me?.ok || !me.result) {
    return NextResponse.json({
      ok: true,
      via: auth.via,
      tokenConfigured: true,
      tokenValid: false,
      httpStatus: meResp.status,
      errorCode: me?.error_code ?? null,
      description: me?.description ?? null,
    });
  }

  const webhookResp = await call("getWebhookInfo");
  const webhook = webhookResp.json as {
    ok?: boolean;
    result?: {
      url?: string;
      pending_update_count?: number;
      last_error_message?: string;
    };
    description?: string;
  } | null;

  const updatesResp = await call("getUpdates?limit=100&timeout=0");
  const updates = updatesResp.json as {
    ok?: boolean;
    result?: TelegramUpdate[];
    description?: string;
    error_code?: number;
  } | null;

  const chats: Array<{ id: string; type: string; title: string }> = [];
  const seen = new Set<string>();

  if (updates?.ok && Array.isArray(updates.result)) {
    for (const u of updates.result) {
      const c = extractChat(u);
      if (!c || c.id === undefined || c.id === null) continue;

      const id = String(c.id);
      if (seen.has(id)) continue;
      seen.add(id);

      const title = String(c.title ?? c.username ?? c.first_name ?? c.last_name ?? "");
      chats.push({ id, type: String(c.type ?? ""), title });
    }
  }

  return NextResponse.json({
    ok: true,
    via: auth.via,
    tokenConfigured: true,
    tokenValid: true,
    bot: {
      id: me.result.id ?? null,
      username: me.result.username ?? null,
      firstName: me.result.first_name ?? null,
    },
    webhook: {
      hasWebhook: Boolean(webhook?.result?.url),
      pendingUpdateCount: webhook?.result?.pending_update_count ?? null,
      lastErrorMessage: webhook?.result?.last_error_message ?? null,
      description: webhook?.description ?? null,
    },
    updates: {
      ok: Boolean(updates?.ok),
      count: Array.isArray(updates?.result) ? updates.result.length : 0,
      errorCode: updates?.error_code ?? null,
      description: updates?.description ?? null,
    },
    chats,
  });
}