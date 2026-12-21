import { NextRequest, NextResponse } from "next/server";
import { and, eq, desc, sql, like, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "../../../../packages/db/src/client";
import { servers } from "../../../../packages/db/src/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(3).max(100),
  gameId: z.string().uuid(),
  address: z.string().min(5),
  port: z.coerce.number().int().min(1).max(65535),
  queryPort: z.coerce.number().int().optional(),
  rconPort: z.coerce.number().int().min(1).max(65535).nullable().optional(),
  rconPassword: z.string().optional(),
  maxPlayers: z.coerce.number().int().min(1),
  isVip: z.boolean().optional(),
  banner: z.string().nullable().optional(),
  logo: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
});
async function mutationAllowed(req: NextRequest): Promise<boolean> {
  const forwarded = req.headers.get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",")[0]?.trim() || "unknown";
  return rateLimit("admin:servers:" + sha256(ip), 60, 60_000);
}
function invalid(error: z.ZodError) {
  return NextResponse.json(
    { error: "INVALID", issues: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
    { status: 400 }
  );
}
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const gameId = url.searchParams.get("gameId") ?? "";
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1) || 1);
  const offset = (page - 1) * 50;
  const filters: SQL[] = [];
  if (gameId) filters.push(eq(servers.gameId, gameId));
  if (q) filters.push(like(servers.name, "%" + q + "%"));
  // Both filters must apply together; the previous code used only filters[0].
  const condition = filters.length > 0 ? and(...filters) : undefined;
  const rows = await db
    .select()
    .from(servers)
    .where(condition)
    .orderBy(desc(servers.createdAt))
    .limit(50)
    .offset(offset);
  const totalRows = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(servers)
    .where(condition);
  return NextResponse.json({ servers: rows, total: totalRows[0]?.c ?? 0, page });
}
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!(await mutationAllowed(req))) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return invalid(parsed.error);
  const [row] = await db
    .insert(servers)
    .values({ ...parsed.data, currentPlayers: 0, votes: 0 })
    .returning();
  return NextResponse.json({ server: row });
}
export async function PUT(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!(await mutationAllowed(req))) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return invalid(parsed.error);
  if (!parsed.data.id) return NextResponse.json({ error: "ID required" }, { status: 400 });
  const { id, ...data } = parsed.data;
  const [row] = await db.update(servers).set(data).where(eq(servers.id, id)).returning();
  return NextResponse.json({ server: row });
}
export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!(await mutationAllowed(req))) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });
  const parsedId = z.string().uuid().safeParse(id);
  if (!parsedId.success) return NextResponse.json({ error: "ID required" }, { status: 400 });
  await db.delete(servers).where(eq(servers.id, parsedId.data));
  return NextResponse.json({ ok: true });
}