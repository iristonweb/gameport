import { NextRequest, NextResponse } from "next/server";
import * as impl from "./route.impl";
import { isDiscordConfigured } from "@/lib/security/oauth-env";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// GAMEPORT-OAUTH-WRAPPER-v1
type RouteHandler = (req: NextRequest) => Promise<Response> | Response;
const handlers = impl as unknown as { GET?: RouteHandler; POST?: RouteHandler };
function unavailable(req: NextRequest): NextResponse {
  const url = new URL("/login?error=discord_unavailable", req.nextUrl.origin);
  return NextResponse.redirect(url, 307);
}
export async function GET(req: NextRequest): Promise<Response> {
  if (!isDiscordConfigured()) return unavailable(req);
  if (handlers.GET) return handlers.GET(req);
  return new NextResponse(null, { status: 405 });
}
export async function POST(req: NextRequest): Promise<Response> {
  if (!isDiscordConfigured()) return unavailable(req);
  if (handlers.POST) return handlers.POST(req);
  return new NextResponse(null, { status: 405 });
}