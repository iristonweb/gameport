import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
import { db } from "../../../../packages/db/src/client";
import { adminAudit, servers } from "../../../../packages/db/src/schema";
async function adminOnly() {
  const u = await getSessionUser();
  if (!u) return null;
  return (await resolveAdmin(u)) ? u : null;
}
async function audit(adminId: string, action: string, target: string | null, detail: unknown) {
  try {
    await db.insert(adminAudit).values({ adminId, action, target, detail: detail as any });
  } catch {}
}
function bad(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}
export async function PATCH(req: NextRequest) {
  const admin = await adminOnly();
  if (!admin) return bad("FORBIDDEN", 403);
  const b: any = await req.json().catch(() => null);
  if (!b?.id) return bad("ID_REQUIRED");
  const set: Record<string, any> = {};
  if (b.action === "vip") set.isVip = true;
  else if (b.action === "unvip") set.isVip = false;
  else if (b.action === "online") set.status = "online";
  else if (b.action === "offline") set.status = "offline";
  if (typeof b.name === "string") set.name = b.name;
  if (typeof b.address === "string") set.address = b.address;
  if (b.port !== undefined) set.port = Number(b.port);
  if (Object.keys(set).length === 0) return bad("NOTHING_TO_UPDATE");
  await db.update(servers).set(set as any).where(eq(servers.id, String(b.id)));
  await audit(admin.id, "server.quick_update", String(b.id), set);
  return NextResponse.json({ ok: true });
}
export async function DELETE(req: NextRequest) {
  const admin = await adminOnly();
  if (!admin) return bad("FORBIDDEN", 403);
  const b: any = await req.json().catch(() => null);
  if (!b?.id) return bad("ID_REQUIRED");
  const id = String(b.id);
  await db.delete(servers).where(eq(servers.id, id));
  await audit(admin.id, "server.quick_delete", id, null);
  return NextResponse.json({ ok: true });
}