import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { notify } from "@/lib/notify";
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

export async function POST(req: NextRequest) {
  const auth = await authorize(req);
  if (!auth.ok) {
    return NextResponse.json(
      { error: "FORBIDDEN", reason: auth.reason },
      { status: auth.status }
    );
  }

  const body = (await req.json().catch(() => ({}))) as { text?: string };
  const text =
    typeof body.text === "string" && body.text.trim()
      ? body.text.trim().slice(0, 1500)
      : `GAMEPORT notify test ${new Date().toISOString()}`;

  const result = await notify(text);

  return NextResponse.json({
    ok: true,
    via: auth.via,
    result,
    configured: {
      telegram: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID),
      discord: Boolean(process.env.DISCORD_WEBHOOK_URL),
    },
  });
}