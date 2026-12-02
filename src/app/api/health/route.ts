import { NextResponse } from 'next/server'
export const dynamic = 'force-dynamic'
export async function GET() {
  return NextResponse.json({
    ok: true,
    service: 'gameport-web',
    time: new Date().toISOString(),
    subsystems: {
      database: Boolean(process.env.DATABASE_URL && process.env.DIRECT_URL),
      auth: Boolean(process.env.AUTH_SECRET),
      redis: Boolean(
        process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
      ),
      worker: Boolean(process.env.WORKER_SHARED_SECRET),
      webhooks: Boolean(process.env.WEBHOOK_HMAC_SECRET),
      rcon: Boolean(process.env.RCON_ENCRYPTION_KEY),
    },
  })
}