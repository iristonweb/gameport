import { NextResponse } from "next/server";
import { loadCatalog } from "@/lib/catalog";
import { sanitizeCatalogResponseRows } from "@/lib/catalog-sanitize";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const { rows, tier, error } = await loadCatalog(500);
  const servers = sanitizeCatalogResponseRows(rows as unknown);
  return NextResponse.json(
    {
      servers,
      tier,
      error,
    },
    {
      headers: {
        "cache-control": "no-store",
      },
    }
  );
}