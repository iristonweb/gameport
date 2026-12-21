import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "../../../../../packages/db/src/client";
import { loadCatalog } from "@/lib/catalog";
import { sanitizeCatalogResponseRows } from "@/lib/catalog-sanitize";
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { headers } from "next/headers";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const EDGE = "public, s-maxage=60, stale-while-revalidate=300";
type Payload = Record<string, unknown>;
function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
function str(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v);
  return s.length > 0 ? s : null;
}
// Явный маппинг jsonb-payload в контракт, который ждёт клиент /servers.
// Не зависим от внутренностей sanitizeCatalogResponseRows.
function mapPayload(p: Payload) {
  const status = str(p.status) ?? "offline";
  return {
    id: str(p.id),
    name: str(p.name) ?? "Без названия",
    game: str(p.game_name) ?? "",
    address: str(p.address) ?? "",
    port: num(p.port),
    players: num(p.current_players),
    maxPlayers: num(p.max_players),
    map: str(p.map),
    mode: str(p.game_mode),
    votes: num(p.votes),
    online: status === "online",
    vip: p.is_vip === true || p.is_vip === "true",
    wipe: str(p.next_wipe_date),
    ping: p.ping_ms == null ? null : num(p.ping_ms),
    logo: str(p.logo),
    banner: str(p.banner),
    activity_score: num(p.activity_score),
    rating: num(p.activity_score),
    // сырые алиасы на случай старых клиентов
    current_players: num(p.current_players),
    max_players: num(p.max_players),
    is_vip: p.is_vip === true || p.is_vip === "true", suspect: p.players_suspect === true || p.players_suspect === "true",
    status,
    game_name: str(p.game_name),
    game_cover: str(p.game_cover),
  };
}
export async function GET() {
  // gp:anon-rate-limit
    const __h = await headers();
    const __ip = __h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? (__h.get("x-real-ip") ?? "unknown");
    if (!(await rateLimit("api:api:v1:1:server:catalog:" + sha256(__ip), 120, 60000))) {
      return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
    }

  try {
    const res = await db.execute(sql`
      SELECT payload FROM server_catalog_cache ORDER BY rank ASC LIMIT 2000
    `);
    const rows = (res as unknown as { rows?: Array<{ payload?: unknown }> }).rows ?? [];
    if (Array.isArray(rows) && rows.length > 0) {
      const servers = rows
        .map((r) => r.payload)
        .filter((p): p is Payload => !!p && typeof p === "object")
        .map(mapPayload);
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