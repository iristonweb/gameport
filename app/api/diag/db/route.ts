import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "../../../../packages/db/src/client";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
interface PgParts {
  present: boolean;
  parseOk?: boolean;
  scheme?: string;
  host?: string;
  port?: string;
  db?: string;
  passLen?: number;
  hasSslmode?: boolean;
  hasPgbouncer?: boolean;
}
function parsePg(value: string | undefined | null): PgParts {
  if (!value) return { present: false };
  const trimmed = value.trim();
  const m = /^(postgres(?:ql)?:\/\/)([^:@/]+)(?::([^@]*))?@([^:/]+):(\d+)\/([^?\s]+)(?:\?(.*))?$/.exec(trimmed);
  if (!m) return { present: true, parseOk: false };
  const query = m[7] ?? "";
  return {
    present: true,
    parseOk: true,
    scheme: m[1].replace(/:\/\//, ""),
    host: m[4],
    port: m[5],
    db: m[6],
    passLen: (m[3] ?? "").length,
    hasSslmode: /(^|[&?])sslmode=/i.test(query),
    hasPgbouncer: /(^|[&?])pgbouncer=true/i.test(query),
  };
}
function maskMessage(raw: string | undefined): string | undefined {
  if (!raw) return raw;
  return raw
    .replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2")
    .replace(/password\s*=\s*[^\s&]+/gi, "password=***")
    .slice(0, 200);
}
function authorized(req: NextRequest): boolean {
  const secret = process.env.GP_DIAG_SECRET ?? "";
  const provided = req.headers.get("x-gp-diag") ?? "";
  return secret.length >= 16 && provided === secret;
}
export async function GET(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  let probe: { ok: boolean; code?: string; message?: string } = { ok: false };
  try {
    await db.execute(sql`SELECT 1`);
    probe = { ok: true };
  } catch (e) {
    const err = e as { code?: string; message?: string };
    probe = { ok: false, code: err.code, message: maskMessage(err.message) };
  }
  return NextResponse.json(
    {
      ok: true,
      databaseUrl: parsePg(process.env.DATABASE_URL),
      directUrl: parsePg(process.env.DIRECT_URL),
      probe,
    },
    { headers: { "cache-control": "no-store" } }
  );
}