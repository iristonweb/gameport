import { NextResponse } from 'next/server';
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { headers } from "next/headers";
import { guardPublicRead } from "@/lib/api-guard";
export const dynamic = 'force-dynamic';
export async function GET() {
  // gp:public-read-guard
  const __guard = await guardPublicRead("v1.1:health");
  if (!__guard.ok) return __guard.response;

  return NextResponse.json({
    status: 'ok',
    service: 'gameport',
    timestamp: new Date().toISOString(),
  });
}