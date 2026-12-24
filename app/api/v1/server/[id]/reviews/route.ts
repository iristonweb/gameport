import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../../../../packages/db/src/client";
import { reviews, users } from "../../../../../../packages/db/src/schema";
import { recordActivity } from "@/lib/achievements";
const Body = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().max(1000).optional() });
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const { id } = await params;
  const existing = await db.select().from(reviews).where(eq(reviews.serverId, id)).limit(1);
  if (existing.some((r) => r.userId === user.id)) return NextResponse.json({ error: "ALREADY_REVIEWED" }, { status: 409 });
  const [r] = await db.insert(reviews).values({ serverId: id, userId: user.id, rating: body.data.rating, comment: body.data.comment }).returning();
  const [u] = await db.select({ name: users.name }).from(users).where(eq(users.id, user.id)).limit(1);
  try { await recordActivity(user.id, "reviews"); } catch {}
  return NextResponse.json({ ok: true, review: { ...r, userName: u?.name ?? "Аноним" } });
}