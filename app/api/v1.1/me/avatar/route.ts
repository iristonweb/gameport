import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { setSessionCookie } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../../packages/db/src/client";
import { users } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
const MAX_SIZE = 2 * 1024 * 1024;
function detectExt(buf: Buffer): "jpg" | "png" | "webp" | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "png";
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }
  return null;
}
function safeId(id: string) {
  return id.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
}
export async function POST(req: NextRequest) {
  const session = await getCheckedSessionUser();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      { error: "STORAGE_NOT_CONFIGURED", message: "Добавь BLOB_READ_WRITE_TOKEN в Vercel для загрузки аватаров." },
      { status: 503 }
    );
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("me:avatar:" + sha256(session.id + ":" + ip), 20, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "INVALID_FORM" }, { status: 400 });
  }
  const file = form.get("file");
  if (!file || typeof file === "string") {
    return NextResponse.json({ error: "FILE_REQUIRED" }, { status: 400 });
  }
  const blob = file as Blob;
  if (blob.size > MAX_SIZE) {
    return NextResponse.json({ error: "FILE_TOO_LARGE", message: "Максимальный размер аватара - 2 MB." }, { status: 413 });
  }
  const buffer = Buffer.from(await blob.arrayBuffer());
  const ext = detectExt(buffer);
  if (!ext) {
    return NextResponse.json({ error: "UNSUPPORTED_IMAGE", message: "Допустимы только JPG, PNG, WEBP." }, { status: 415 });
  }
  const { put } = await import("@vercel/blob");
  const pathname = `avatars/${safeId(session.id)}/${randomUUID()}.${ext}`;
  const uploaded = await put(pathname, blob, { access: "public" });
  await db.update(users).set({ customImage: uploaded.url }).where(eq(users.id, session.id));
  const [u] = await db
    .select({
      id: users.id,
      steamId: users.steamId,
      name: users.name,
      image: users.image,
      customImage: users.customImage,
      isPro: users.isPro,
    })
    .from(users)
    .where(eq(users.id, session.id))
    .limit(1);
  if (u) {
    await setSessionCookie({
      id: u.id,
      steamId: u.steamId ?? session.steamId,
      name: u.name ?? session.name,
      avatar: u.customImage ?? u.image ?? null,
      isPro: Boolean(u.isPro),
    });
  }
  return NextResponse.json({ ok: true, url: uploaded.url });
}
export async function DELETE() {
  const session = await getCheckedSessionUser();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  await db.update(users).set({ customImage: null }).where(eq(users.id, session.id));
  const [u] = await db
    .select({
      id: users.id,
      steamId: users.steamId,
      name: users.name,
      image: users.image,
      customImage: users.customImage,
      isPro: users.isPro,
    })
    .from(users)
    .where(eq(users.id, session.id))
    .limit(1);
  if (u) {
    await setSessionCookie({
      id: u.id,
      steamId: u.steamId ?? session.steamId,
      name: u.name ?? session.name,
      avatar: u.customImage ?? u.image ?? null,
      isPro: Boolean(u.isPro),
    });
  }
  return NextResponse.json({ ok: true });
}