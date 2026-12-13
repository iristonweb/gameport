import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { clearSessionCookie } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../../packages/db/src/client";
import { localAccounts, users } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
const Body = z
  .object({
    currentPassword: z.string().min(1).max(72),
    newPassword: z.string().min(8).max(72),
    confirmPassword: z.string().min(8).max(72),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { message: "PARITY_MISMATCH" });
export async function POST(req: NextRequest) {
  const session = await getCheckedSessionUser();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("me:password:" + sha256(session.id + ":" + ip), 8, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message;
    return NextResponse.json({ error: msg === "PARITY_MISMATCH" ? "PASSWORD_MISMATCH" : "INVALID" }, { status: 400 });
  }
  const { currentPassword, newPassword } = parsed.data;
  const [local] = await db.select().from(localAccounts).where(eq(localAccounts.userId, session.id)).limit(1);
  if (!local) return NextResponse.json({ error: "LOCAL_ACCOUNT_REQUIRED" }, { status: 403 });
  if (!verifyPassword(currentPassword, local.passwordHash)) {
    return NextResponse.json({ error: "INVALID_CURRENT_PASSWORD" }, { status: 401 });
  }
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx.update(localAccounts).set({ passwordHash: hashPassword(newPassword) }).where(eq(localAccounts.userId, session.id));
    await tx.update(users).set({ passwordChangedAt: now }).where(eq(users.id, session.id));
  });
  await clearSessionCookie();
  return NextResponse.json({ ok: true, reloginRequired: true });
}