import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { db } from "../../../../../packages/db/src/client";
import { servers, games } from "../../../../../packages/db/src/schema";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
const Query = z.object({
  addr: z.string().regex(/^[a-zA-Z0-9.\-]+:\d{1,5}$/).optional(),
  id: z.uuid().optional(),
}).refine((d) => d.addr || d.id, "addr or id required");
async function lookup(addr?: string, id?: string) {
  const base = db.select({ s: servers, g: games }).from(servers).leftJoin(games, eq(servers.gameId, games.id));
  if (id) return (await base.where(eq(servers.id, id)).limit(1))[0] ?? null;
  const i = addr!.lastIndexOf(":");
  const host = addr!.slice(0, i); const port = Number(addr!.slice(i + 1));
  return (await base.where(and(eq(servers.address, host), eq(servers.port, port))).limit(1))[0] ?? null;
}
export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit(`api:status:${sha256(ip)}`, 60, 60_000))) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const parsed = Query.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_QUERY", issues: parsed.error.issues }, { status: 400 });
  try {
    const row = await lookup(parsed.data.addr, parsed.data.id);
    if (!row) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    const { s, g } = row;
    return NextResponse.json({
      name: s.name, game: g?.name ?? null, address: s.address, port: s.port,
      online: s.status === "online", players: s.currentPlayers ?? 0, maxPlayers: s.maxPlayers ?? 0,
      map: s.map, pingMs: s.pingMs, votes: s.votes ?? 0, updatedAt: s.updatedAt,
    });
  } catch {
    return NextResponse.json({ error: "DB_UNAVAILABLE" }, { status: 503 });
  }
}