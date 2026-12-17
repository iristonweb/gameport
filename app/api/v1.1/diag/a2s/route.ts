import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { probeA2s } from "@/lib/diag/a2s-probe";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const Query = z.object({
  type: z.string().min(2).max(32).default("rust"),
  host: z.string().min(7).max(64),
  port: z.coerce.number().int().min(1).max(65535),
});
function authorized(req: NextRequest): boolean {
  const secret = process.env.GP_DIAG_SECRET ?? process.env.CRON_SECRET;
  if (!secret) return false;
  const provided = req.headers.get("x-diag-secret") ?? "";
  return provided.length > 0 && provided === secret;
}
export async function GET(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "unknown";
  if (!(await rateLimit("diag:a2s:" + sha256(ip), 20, 60_000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const url = new URL(req.url);
  const parsed = Query.safeParse({
    type: url.searchParams.get("type") ?? "rust",
    host: url.searchParams.get("host"),
    port: url.searchParams.get("port"),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID", issues: parsed.error.issues.map((i) => i.path.join(".")) }, { status: 400 });
  }
  const outcome = await probeA2s(parsed.data, 6000);
  return NextResponse.json(
    { platform: "vercel", runtime: "nodejs", ...outcome },
    { headers: { "cache-control": "no-store" } }
  );
}