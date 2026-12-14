import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "../../../../packages/db/src/client";
import { games } from "../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const rows = await db
    .select({ id: games.id, slug: games.slug, name: games.name, coverImage: games.coverImage })
    .from(games)
    .orderBy(asc(games.name));
  return NextResponse.json({ ok: true, games: rows });
}