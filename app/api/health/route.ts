import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "gameport-web",
    time: new Date().toISOString(),
    subsystems: {
      database: Boolean(process.env.DATABASE_URL),
      auth: Boolean(process.env.AUTH_SECRET),
      steamApi: Boolean(process.env.AUTH_STEAM_API_KEY),
      worker: Boolean(process.env.WORKER_SHARED_SECRET),
      webhooks: Boolean(process.env.WEBHOOK_HMAC_SECRET),
      rcon: Boolean(process.env.RCON_ENCRYPTION_KEY),
    },
  });
}
