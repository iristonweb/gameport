import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { requireAdmin } from "@/lib/admin-auth";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import {
  buildObjectKey,
  extensionForMime,
  isAllowedSize,
  isFileLike,
  sanitizeKind,
  MAX_UPLOAD_BYTES,
} from "@/lib/security/upload-policy";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const forwarded = req.headers.get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",")[0]?.trim() || "unknown";
  const allowed = await rateLimit("admin:upload:" + sha256(ip), 30, 60_000);
  if (!allowed) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "INVALID_FORM" }, { status: 400 });
  const rawFile = form.get("file");
  const rawKind = form.get("kind");
  if (!isFileLike(rawFile)) return NextResponse.json({ error: "NO_FILE" }, { status: 400 });
  const kind = sanitizeKind(typeof rawKind === "string" ? rawKind : "");
  if (!kind) return NextResponse.json({ error: "INVALID_KIND" }, { status: 400 });
  if (!isAllowedSize(rawFile.size)) {
    return NextResponse.json(
      { error: "INVALID_SIZE", maxBytes: MAX_UPLOAD_BYTES },
      { status: 400 }
    );
  }
  // Extension is derived from the declared MIME allowlist, never from file.name.
  const ext = extensionForMime(rawFile.type);
  if (!ext) {
    return NextResponse.json(
      { error: "UNSUPPORTED_TYPE", allowed: ["image/png", "image/jpeg", "image/webp", "image/gif", "application/zip"] },
      { status: 415 }
    );
  }
  const key = buildObjectKey(kind, ext, Date.now(), randomUUID().replace(/-/g, "").slice(0, 12));
  const blob = await put(key, rawFile, {
    access: "public",
    contentType: rawFile.type,
    addRandomSuffix: false,
  });
  return NextResponse.json({ url: blob.url });
}