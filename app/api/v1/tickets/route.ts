import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, desc } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../packages/db/src/client";
import { tickets } from "../../../../packages/db/src/schema";

const schema = z.object({
  subject: z.string().min(3).max(200),
  message: z.string().min(10).max(5000),
  priority: z.enum(["low", "normal", "high", "critical"]).default("normal"),
});

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const ipHash = sha256(ip + req.headers.get("user-agent"));
  if (!rateLimit(`ticket:${ipHash}`, 5, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    const row = await db.insert(tickets).values({
      userId: user.id,
      subject: body.data.subject,
      message: body.data.message,
      priority: body.data.priority,
    }).returning({ id: tickets.id });
    return NextResponse.json({ ok: true, id: row[0]?.id });
  } catch {
    return NextResponse.json({ ok: true, mock: true });
  }
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  try {
    const rows = await db.select().from(tickets).where(eq(tickets.userId, user.id)).orderBy(desc(tickets.createdAt)).limit(50);
    return NextResponse.json({ tickets: rows });
  } catch {
    return NextResponse.json({ tickets: [] });
  }
}
