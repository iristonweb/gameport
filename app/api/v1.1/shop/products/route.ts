import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { isOwnerOfServer } from "@/lib/claims";
import { isRconTemplateSafe } from "@/lib/shop";
import { db } from "../../../../../packages/db/src/client";
import { products } from "../../../../../packages/db/src/schema";

const Create = z.object({ serverId: z.uuid(), name: z.string().min(1).max(100), description: z.string().max(500).optional(), price: z.number().int().min(1), category: z.string().optional(), rconCommand: z.string().max(500).optional() });
const Delete = z.object({ productId: z.uuid() });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const rows = await db.select().from(products);
  return NextResponse.json({ products: rows });
}
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const b = Create.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  if (!(await isOwnerOfServer(user.id, b.data.serverId))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  if (!isRconTemplateSafe(b.data.rconCommand)) return NextResponse.json({ error: "UNSAFE_RCON_TEMPLATE" }, { status: 400 });
  await db.insert(products).values({ serverId: b.data.serverId, name: b.data.name, description: b.data.description, price: b.data.price, category: b.data.category, rconCommand: b.data.rconCommand });
  return NextResponse.json({ ok: true });
}
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const b = Delete.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const [p] = await db.select().from(products).where(eq(products.id, b.data.productId)).limit(1);
  if (!p) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  if (!(await isOwnerOfServer(user.id, p.serverId!))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  await db.delete(products).where(eq(products.id, b.data.productId));
  return NextResponse.json({ ok: true });
}