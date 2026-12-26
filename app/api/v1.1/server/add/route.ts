import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { notify } from "@/lib/notify";
import { recordActivity } from "@/lib/achievements";
import { db } from "../../../../../packages/db/src/client";
import { games, servers, serverModeration, projects } from "../../../../../packages/db/src/schema";

const Body = z.object({
  gameId: z.uuid(),
  name: z.string().min(3).max(120),
  address: z.string().min(3).max(253).regex(/^[a-zA-Z0-9.-]+$|^\d{1,3}(\.\d{1,3}){3}$/, "Invalid host or IP"),
  port: z.number().int().min(1).max(65535),
  projectId: z.uuid().optional(),
});

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("add-server:" + sha256(user.id + ":" + ip), 5, 3600000))) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID", issues: body.error.issues }, { status: 400 });
  const address = body.data.address.trim().toLowerCase();
  const game = await db.select({ id: games.id }).from(games).where(eq(games.id, body.data.gameId)).limit(1);
  if (!game[0]) return NextResponse.json({ error: "GAME_NOT_FOUND" }, { status: 400 });

  let projectId: string | null = null;
  if (body.data.projectId) {
    const proj = await db
      .select({ id: projects.id, ownerId: projects.ownerId })
      .from(projects)
      .where(eq(projects.id, body.data.projectId))
      .limit(1);
    if (!proj[0]) return NextResponse.json({ error: "PROJECT_NOT_FOUND" }, { status: 400 });
    if (proj[0].ownerId !== user.id) return NextResponse.json({ error: "PROJECT_NOT_OWNED" }, { status: 403 });
    projectId = proj[0].id;
  }

  const existing = await db.select({ id: servers.id }).from(servers).where(and(eq(servers.address, address), eq(servers.port, body.data.port))).limit(1);
  if (existing[0]) return NextResponse.json({ ok: true, existing: true, serverId: existing[0].id });

  const values: Record<string, unknown> = {
    gameId: body.data.gameId, name: body.data.name.trim(), address, port: body.data.port, projectId,
    status: "offline", currentPlayers: 0, maxPlayers: 0, votes: 0, isVip: false, tags: [], pingMs: null, queryPort: null, map: null, gameMode: null,
  };
  try {
    const rows = await db.insert(servers).values(values as any).returning();
    const row = rows[0];
    if (!row) return NextResponse.json({ error: "INSERT_FAILED" }, { status: 500 });
    await notify("\uD83D\uDD25 \u041D\u043E\u0432\u044B\u0439 \u0441\u0435\u0440\u0432\u0435\u0440 \u043D\u0430 \u043C\u043E\u0434\u0435\u0440\u0430\u0446\u0438\u0438: " + body.data.name + " (" + address + ":" + body.data.port + ")");
    try { await db.insert(serverModeration).values({ serverId: row.id, submitterId: user.id, status: 'pending' }); } catch {}
    try { await recordActivity(user.id, "servers"); } catch {}
    return NextResponse.json({ ok: true, existing: false, serverId: row.id, projectId, moderation: 'pending' });
  } catch (e) {
    const again = await db.select({ id: servers.id }).from(servers).where(and(eq(servers.address, address), eq(servers.port, body.data.port))).limit(1);
    if (again[0]) return NextResponse.json({ ok: true, existing: true, serverId: again[0].id });
    console.error("[add-server]", e);
    return NextResponse.json({ error: "ADD_FAILED" }, { status: 500 });
  }
}