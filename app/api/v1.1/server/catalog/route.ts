import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "../../../../../packages/db/src/client";
import { loadCatalog } from "@/lib/catalog";
import { sanitizeCatalogResponseRows } from "@/lib/catalog-sanitize";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const EDGE = "public, s-maxage=60, stale-while-revalidate=300";
export async function GET() {
  // Cache-first: один лёгкий SELECT из server_catalog_cache вместо тяжёлого JOIN на каждый HIT.
  try {
    const res = await db.execute(sql`
      SELECT payload FROM server_catalog_cache ORDER BY rank ASC LIMIT 500
    `);
    const rows = (res as unknown as { rows?: Array<{ payload?: unknown }> }).rows ?? [];
    if (Array.isArray(rows) && rows.length > 0) {
      const payloads = rows.map((r) => r.payload).filter((p) => p && typeof p === "object");
      const servers = sanitizeCatalogResponseRows(payloads as unknown);
      return NextResponse.json(
        { servers, tier: 1, error: null },
        { headers: { "cache-control": EDGE } }
      );
    }
  } catch {
    // fall through to live
  }
  const { rows, tier, error } = await loadCatalog(500);
  const servers = sanitizeCatalogResponseRows(rows as unknown);
  return NextResponse.json(
    { servers, tier, error },
    { headers: { "cache-control": error ? "no-store" : EDGE } }
  );
}