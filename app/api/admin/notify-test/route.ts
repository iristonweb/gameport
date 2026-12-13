import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
import { notify } from "@/lib/notify";
export async function POST() {
  const u = await getSessionUser();
  if (!u || !(await resolveAdmin(u))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  await notify("🔔 GAMEPORT: тестовое уведомление от админ-панели");
  return NextResponse.json({ ok: true });
}