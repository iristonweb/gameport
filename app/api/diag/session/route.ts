import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";
import { db } from "../../../../packages/db/src/client";
import { users } from "../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function maskId(id: string | null | undefined): string | null {
  if (!id) return null;
  if (id.length <= 8) return id[0] + "**";
  return id.slice(0, 4) + "**" + id.slice(-2);
}
function maskName(name: string | null | undefined): string | null {
  if (!name) return null;
  const clean = String(name).trim();
  if (clean.length <= 2) return clean[0] + "**";
  return clean.slice(0, 2) + "**";
}
export async function GET(req: NextRequest) {
  const secret = process.env.GP_DIAG_SECRET;
  if (!secret || secret.length < 16) {
    return NextResponse.json(
      {
        error: "DIAG_NOT_CONFIGURED",
        message: "Set GP_DIAG_SECRET in Vercel environment variables.",
      },
      { status: 503 }
    );
  }
  const provided = req.headers.get("x-gp-diag");
  if (!provided || provided !== secret) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value ?? null;
  const jwt = token ? await verifySessionToken(token) : null;
  let dbOk = false;
  let dbError: string | null = null;
  try {
    await db.select({ id: users.id }).from(users).limit(1);
    dbOk = true;
  } catch (error) {
    dbError = error instanceof Error ? error.message.slice(0, 180) : "unknown";
  }
  let userFound = false;
  let passwordChangedAt: number | null = null;
  let accepted = false;
  let identity: Record<string, unknown> | null = null;
  if (jwt) {
    try {
      const [row] = await db
        .select({
          id: users.id,
          steamId: users.steamId,
          name: users.name,
          role: users.role,
          isPro: users.isPro,
          passwordChangedAt: users.passwordChangedAt,
        })
        .from(users)
        .where(eq(users.id, jwt.id))
        .limit(1);
      userFound = Boolean(row);
      if (row) {
        const changed = row.passwordChangedAt
          ? Math.floor(new Date(row.passwordChangedAt).getTime() / 1000)
          : null;
        passwordChangedAt = changed;
        const iat = Number(jwt.iat ?? 0);
        accepted = changed === null || (iat > 0 && iat >= changed);
        identity = {
          id: maskId(row.id),
          role: row.role ?? null,
          isPro: Boolean(row.isPro),
          steamBound: Boolean(row.steamId) && !String(row.steamId).startsWith("local:"),
          nameMasked: maskName(row.name),
        };
      }
    } catch (error) {
      dbError = error instanceof Error ? error.message.slice(0, 180) : "unknown";
    }
  }
  return NextResponse.json({
    ok: true,
    env: {
      authSecretOk: (process.env.AUTH_SECRET ?? "").length >= 32,
      databaseUrlOk: Boolean(process.env.DATABASE_URL),
      blobOk: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      diagSecretLen: secret.length,
    },
    cookie: {
      present: Boolean(token),
      length: token?.length ?? 0,
    },
    jwt: {
      present: Boolean(jwt),
      sub: jwt ? maskId(jwt.id) : null,
      iat: jwt?.iat ?? null,
    },
    db: {
      ok: dbOk,
      error: dbError,
    },
    session: {
      userFound,
      passwordChangedAt,
      accepted,
      identity,
    },
  });
}