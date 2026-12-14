import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { requireRealSteam } from "@/lib/auth/guard";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../../packages/db/src/client";
import { projects, serverClaims, servers, users } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
const Img = z
  .string()
  .max(400000)
  .refine((v) => v.startsWith("https://") || v.startsWith("data:image/"), "BAD_IMAGE");
const Body = z.object({
  serverId: z.string().uuid(),
  logo: Img.optional(),
  banner: Img.optional(),
});
export async function POST(req: NextRequest) {
  const guard = await requireRealSteam();
  if (!guard.ok) return guard.response;
  const user = guard.user;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("server:media:" + sha256(user.id + ":" + ip), 30, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const { serverId, logo, banner } = parsed.data;
  if (logo === undefined && banner === undefined) return NextResponse.json({ error: "NOTHING_TO_SET" }, { status: 400 });
  const [srv] = await db.select().from(servers).where(eq(servers.id, serverId)).limit(1);
  if (!srv) return NextResponse.json({ error: "SERVER_NOT_FOUND" }, { status: 404 });
  let allowed = false;
  const [me] = await db.select({ role: users.role }).from(users).where(eq(users.id, user.id)).limit(1);
  if (me?.role === "admin" || me?.role === "owner") allowed = true;
  if (!allowed && srv.projectId) {
    const [p] = await db.select({ ownerId: projects.ownerId }).from(projects).where(eq(projects.id, srv.projectId)).limit(1);
    if (p?.ownerId === user.id) allowed = true;
  }
  if (!allowed) {
    const [c] = await db
      .select({ id: serverClaims.id })
      .from(serverClaims)
      .where(and(eq(serverClaims.serverId, serverId), eq(serverClaims.userId, user.id), eq(serverClaims.status, "verified")))
      .limit(1);
    if (c) allowed = true;
  }
  if (!allowed) return NextResponse.json({ error: "OWNER_REQUIRED" }, { status: 403 });
  const patch: { logo?: string; banner?: string } = {};
  if (logo !== undefined) patch.logo = logo;
  if (banner !== undefined) patch.banner = banner;
  await db.update(servers).set(patch).where(eq(servers.id, serverId));
  return NextResponse.json({ ok: true });
}