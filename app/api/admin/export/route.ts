import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
import { db } from "../../../../packages/db/src/client";
import { servers, users, payments, serverVotes } from "../../../../packages/db/src/schema";
export async function GET(req: NextRequest) {
  const u = await getSessionUser();
  if (!u || !(await resolveAdmin(u))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const resource = req.nextUrl.searchParams.get("resource") ?? "servers";
  const rows: Record<string, unknown>[] =
    resource === "users" ? await db.select().from(users).orderBy(desc(users.createdAt)).limit(1000) :
    resource === "payments" ? await db.select().from(payments).orderBy(desc(payments.createdAt)).limit(1000) :
    resource === "votes" ? await db.select().from(serverVotes).orderBy(desc(serverVotes.votedAt)).limit(1000) :
    await db.select().from(servers).orderBy(desc(servers.createdAt)).limit(1000);
  if (rows.length === 0) return new NextResponse("empty", { headers: { "Content-Type": "text/csv" } });
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
  return new NextResponse(csv, { headers: { "Content-Type": "text/csv", "Content-Disposition": "attachment; filename=" + resource + ".csv" } });
}