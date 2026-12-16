import { NextResponse } from "next/server";
import { loadCatalog } from "@/lib/catalog";
import { normalizeText, normalizeNullable } from '../../../../../lib/text/normalize';
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const { rows, tier, error } = await loadCatalog(500);
  return NextResponse.json({ servers: rows, tier, error });
}