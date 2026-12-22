import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const P = p => path.join(R, p);
const exists = p => fs.existsSync(P(p));
const rd = p => fs.readFileSync(P(p), "utf8");
const wr = (p, s) => { fs.mkdirSync(path.dirname(P(p)), { recursive: true }); fs.writeFileSync(P(p), s, "utf8"); };
const file = "app/api/admin/settings/route.ts";
if (!exists(file)) { console.log("MISSING " + file); process.exit(1); }
const src = rd(file);
const FIXED = `import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const u = await getSessionUser();
  if (!u || !(await resolveAdmin(u))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const has = (k: string) => !!process.env[k];
  return NextResponse.json({
    env: {
      robokassa: has("ROBOKASSA_LOGIN") && has("ROBOKASSA_PASSWORD_1") && has("ROBOKASSA_PASSWORD_2"),
      robokassaTest: process.env.ROBOKASSA_TEST === "1",
      cron: has("CRON_SECRET"),
      telegram: has("TELEGRAM_BOT_TOKEN") && has("TELEGRAM_CHAT_ID"),
      discord: has("DISCORD_WEBHOOK_URL"),
      smtp: has("SMTP_HOST") && has("SMTP_USER") && has("SMTP_PASS"),
      steam: has("AUTH_STEAM_API_KEY"),
      upstash: has("UPSTASH_REDIS_REST_URL") && has("UPSTASH_REDIS_REST_TOKEN"),
      rcon: has("RCON_ENCRYPTION_KEY"),
      worker: has("WORKER_SHARED_SECRET"),
      diag: has("GP_DIAG_SECRET"),
    },
  });
}
`;
wr(file, FIXED);
console.log("FIXED: " + file);
console.log("  Before: has(\"Интеграция временно недоступна...\")");
console.log("  After:  has(\"ROBOKASSA_LOGIN\"), has(\"TELEGRAM_BOT_TOKEN\"), etc.");