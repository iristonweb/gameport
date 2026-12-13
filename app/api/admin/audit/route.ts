import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
import { db } from "../../../../packages/db/src/client";
import { adminAudit } from "../../../../packages/db/src/schema";
export async function GET() {
  const u = await getSessionUser();
  if (!u || !(await resolveAdmin(u))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const rows = await db.select().from(adminAudit).orderBy(desc(adminAudit.createdAt)).limit(100);
  return NextResponse.json({ rows });
}