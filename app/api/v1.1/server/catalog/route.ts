import { NextResponse } from "next/server";
import { loadCatalog } from "@/lib/catalog";
import { normalizeCatalogRows } from "@/lib/text/catalog-normalize";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const { rows, tier, error } = await loadCatalog(500);
  return NextResponse.json({ servers: normalizeCatalogRows(rows), tier, error });
}