import { NextRequest, NextResponse } from "next/server";
import { eq, desc, sql, like } from "drizzle-orm";
import { db } from "../../../../packages/db/src/client";
import { servers } from "../../../../packages/db/src/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { z } from "zod";
const schema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(3).max(100),
  gameId: z.string().uuid(),
  address: z.string().min(5),
  port: z.coerce.number().int().min(1).max(65535),
  queryPort: z.coerce.number().int().optional(),
  rconPassword: z.string().optional(),
  maxPlayers: z.coerce.number().int().min(1),
  isVip: z.boolean().optional(),
  banner: z.string().nullable().optional(),
  logo: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
});
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const gameId = url.searchParams.get("gameId") ?? "";
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
  const offset = (page - 1) * 50;
  const where = [];
  if (gameId) where.push(eq(servers.gameId, gameId));
  if (q) where.push(like(servers.name, `%${q}%`));
  const rows = await db.select().from(servers)
    .where(where.length ? where[0] : undefined)
    .orderBy(desc(servers.createdAt))
    .limit(50).offset(offset);
  const total = await db.select({ c: sql`count(*)::int` }).from(servers);
  return NextResponse.json({ servers: rows, total: total[0]?.c ?? 0, page });
}
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const body = schema.parse(await req.json());
  const [row] = await db.insert(servers).values({ ...body, currentPlayers: 0, votes: 0 }).returning();
  return NextResponse.json({ server: row });
}
export async function PUT(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const body = schema.parse(await req.json());
  if (!body.id) return NextResponse.json({ error: "ID required" }, { status: 400 });
  const { id, ...data } = body;
  const [row] = await db.update(servers).set(data).where(eq(servers.id, id)).returning();
  return NextResponse.json({ server: row });
}
export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });
  await db.delete(servers).where(eq(servers.id, id));
  return NextResponse.json({ ok: true });
}