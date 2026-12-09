import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { createClaim } from "@/lib/claims";
import { db } from "../../../../../../packages/db/src/client";
import { servers } from "../../../../../../packages/db/src/schema";
const Body = z.object({ serverId: z.uuid() });
export async function POST(req: NextRequest) {
  const user = await getSessionUser(); if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit(`claim:${sha256(ip)}`, 10, 3600_000))) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const body = Body.safeParse(await req.json().catch(() => null)); if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const srv = (await db.select().from(servers).where(eq(servers.id, body.data.serverId)).limit(1))[0];
  if (!srv) return NextResponse.json({ error: "SERVER_NOT_FOUND" }, { status: 404 });
  const { challenge, claimId } = await createClaim(body.data.serverId, user.id);
  return NextResponse.json({ claimId, challenge, instruction: `Добавьте токен "${challenge}" в hostname, MOTD или описание сервера. Проверка выполнится при следующем обновлении.` });
}