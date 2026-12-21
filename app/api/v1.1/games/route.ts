import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "../../../../packages/db/src/client";
import { games } from "../../../../packages/db/src/schema";
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { headers } from "next/headers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sanitizeError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return raw
    .replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2")
    .replace(/password\s*=\s*[^\s&]+/gi, "password=***")
    .slice(0, 180);
}

export async function GET() {
  // gp:anon-rate-limit
    const __h = await headers();
    const __ip = __h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? (__h.get("x-real-ip") ?? "unknown");
    if (!(await rateLimit("api:api:v1:1:games:" + sha256(__ip), 120, 60000))) {
      return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
    }

  try {
    const rows = await db
      .select({
        id: games.id,
        slug: games.slug,
        name: games.name,
        coverImage: games.coverImage,
      })
      .from(games)
      .orderBy(asc(games.name));

    return NextResponse.json({ ok: true, games: rows }, { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch (error) {
    console.error("[games] failed", sanitizeError(error));

    return NextResponse.json(
      {
        ok: false,
        error: "DATABASE_UNAVAILABLE",
      },
      {
        status: 503,
        headers: {
          "cache-control": "no-store",
        },
      }
    );
  }
}