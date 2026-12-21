import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { isOwnerOfServer } from "@/lib/claims";
import { createKey, listKeys, revokeKey } from "@/lib/apikeys";
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
import { headers } from "next/headers";
export const dynamic = "force-dynamic";
const Create = z.object({ serverId: z.uuid(), label: z.string().min(1).max(64).default("default") });
const Revoke = z.object({ id: z.uuid() });
export async function GET() {
  // gp:anon-rate-limit
    const __h = await headers();
    const __ip = __h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? (__h.get("x-real-ip") ?? "unknown");
    if (!(await rateLimit("api:api:v1:1:server:apikeys:" + sha256(__ip), 120, 60000))) {
      return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
    }

  const user = await getSessionUser(); if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  return NextResponse.json({ keys: await listKeys(user.id) });
}
export async function POST(req: NextRequest) {
  const user = await getSessionUser(); if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = Create.safeParse(await req.json().catch(() => null)); if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  if (!(await isOwnerOfServer(user.id, body.data.serverId))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const { plaintext, prefix } = await createKey(body.data.serverId, user.id, body.data.label);
  return NextResponse.json({ prefix, plaintext, warn: "Сохраните ключ - он больше не будет показан." });
}
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser(); if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = Revoke.safeParse(await req.json().catch(() => null)); if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  await revokeKey(body.data.id, user.id);
  return NextResponse.json({ ok: true });
}