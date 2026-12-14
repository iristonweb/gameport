import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
export async function GET() {
  const u = await getSessionUser();
  if (!u || !(await resolveAdmin(u))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const has = (k: string) => !!process.env[k];
  return NextResponse.json({ env: {
    robokassa: has("Интеграция временно недоступна. Попробуй позже.") && has("Интеграция временно недоступна. Попробуй позже.") && has("Интеграция временно недоступна. Попробуй позже."),
    robokassaTest: process.env.ROBOKASSA_TEST === "1",
    cron: has("CRON_SECRET"),
    telegram: has("Интеграция временно недоступна. Попробуй позже.") && has("Интеграция временно недоступна. Попробуй позже."),
    discord: has("Интеграция временно недоступна. Попробуй позже."),
    smtp: has("Интеграция временно недоступна. Попробуй позже.") && has("Интеграция временно недоступна. Попробуй позже.") && has("Интеграция временно недоступна. Попробуй позже."),
  } });
}