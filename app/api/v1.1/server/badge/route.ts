import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { db } from "../../../../../packages/db/src/client";
import { servers } from "../../../../../packages/db/src/schema";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
const Query = z.object({
  addr: z.string().regex(/^[a-zA-Z0-9.\-]+:\d{1,5}$/).optional(),
  id: z.uuid().optional(),
}).refine((d) => d.addr || d.id, "addr or id required");
function esc(s: string) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit(`api:badge:${sha256(ip)}`, 120, 60_000))) return new NextResponse("rate limited", { status: 429 });
  const parsed = Query.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return new NextResponse("invalid query", { status: 400 });
  try {
    const { addr, id } = parsed.data;
    let row;
    if (id) {
      row = (await db.select().from(servers).where(eq(servers.id, id)).limit(1))[0];
    } else {
      const i = addr!.lastIndexOf(":");
      const host = addr!.slice(0, i);
      const port = Number(addr!.slice(i + 1));
      row = (await db.select().from(servers).where(and(eq(servers.address, host), eq(servers.port, port))).limit(1))[0];
    }
    const online = row?.status === "online";
    const label = row ? `${row.currentPlayers ?? 0}/${row.maxPlayers ?? 0}` : "n/a";
    const dot = online ? "#FF6A00" : "#9A9186";
    const status = online ? "ONLINE" : "OFFLINE";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="190" height="30" role="img" aria-label="GAMEPORT server status">
  <rect width="190" height="30" rx="6" fill="#0A0A0B"/>
  <circle cx="16" cy="15" r="5" fill="${dot}"/>
  <text x="30" y="19" font-family="monospace" font-size="11" fill="#F5F6F7" font-weight="bold">GAMEPORT</text>
  <text x="104" y="19" font-family="monospace" font-size="11" fill="${dot}">${status}</text>
  <text x="158" y="19" font-family="monospace" font-size="11" fill="#F5F6F7">${esc(label)}</text>
</svg>`;
    return new NextResponse(svg, { headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=60" } });
  } catch {
    return new NextResponse("db unavailable", { status: 503 });
  }
}