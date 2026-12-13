import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
export async function GET() {
  const u = await getSessionUser();
  if (!u || !(await resolveAdmin(u))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const has = (k: string) => !!process.env[k];
  return NextResponse.json({ env: {
    robokassa: has("ROBOKASSA_LOGIN") && has("ROBOKASSA_PASSWORD_1") && has("ROBOKASSA_PASSWORD_2"),
    robokassaTest: process.env.ROBOKASSA_TEST === "1",
    cron: has("CRON_SECRET"),
    telegram: has("TELEGRAM_BOT_TOKEN") && has("TELEGRAM_CHAT_ID"),
    discord: has("DISCORD_WEBHOOK_URL"),
    smtp: has("SMTP_HOST") && has("SMTP_USER") && has("SMTP_PASS"),
  } });
}