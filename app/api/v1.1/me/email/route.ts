import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, ne } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { clearSessionCookie } from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/password";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../../packages/db/src/client";
import { localAccounts, users } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
const Body = z.object({
  currentPassword: z.string().min(1).max(72),
  newEmail: z.string().trim().email().max(254),
});
export async function POST(req: NextRequest) {
  const session = await getCheckedSessionUser();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("me:email:" + sha256(session.id + ":" + ip), 8, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const { currentPassword, newEmail } = parsed.data;
  const [local] = await db.select().from(localAccounts).where(eq(localAccounts.userId, session.id)).limit(1);
  if (!local) return NextResponse.json({ error: "LOCAL_ACCOUNT_REQUIRED" }, { status: 403 });
  if (!verifyPassword(currentPassword, local.passwordHash)) {
    return NextResponse.json({ error: "INVALID_CURRENT_PASSWORD" }, { status: 401 });
  }
  const [emailUser] = await db.select({ id: users.id }).from(users).where(and(eq(users.email, newEmail), ne(users.id, session.id))).limit(1);
  if (emailUser) return NextResponse.json({ error: "EMAIL_TAKEN" }, { status: 409 });
  const [emailLocal] = await db
    .select({ userId: localAccounts.userId })
    .from(localAccounts)
    .where(and(eq(localAccounts.email, newEmail), ne(localAccounts.userId, session.id)))
    .limit(1);
  if (emailLocal) return NextResponse.json({ error: "EMAIL_TAKEN" }, { status: 409 });
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx.update(users).set({ email: newEmail, emailVerified: null, passwordChangedAt: now }).where(eq(users.id, session.id));
    await tx.update(localAccounts).set({ email: newEmail, emailVerifiedAt: null }).where(eq(localAccounts.userId, session.id));
  });
  await clearSessionCookie();
  return NextResponse.json({ ok: true, reloginRequired: true });
}