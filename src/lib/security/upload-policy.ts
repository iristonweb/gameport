export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TO_EXT: Readonly<Record<string, string>> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/zip": "zip",
};
export function extensionForMime(mime: string): string | null {
  const normalized = mime.trim().toLowerCase();
  return ALLOWED_MIME_TO_EXT[normalized] ?? null;
}
export function isAllowedMime(mime: string): boolean {
  return extensionForMime(mime) !== null;
}
export function sanitizeKind(kind: string): string | null {
  const normalized = kind.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(normalized)) return null;
  return normalized;
}
export function isAllowedSize(size: number): boolean {
  return Number.isFinite(size) && size > 0 && size <= MAX_UPLOAD_BYTES;
}
export function buildObjectKey(kind: string, ext: string, nowMs: number, token: string): string {
  return kind + "-" + String(nowMs) + "-" + token + "." + ext;
}
export function isFileLike(value: unknown): value is File {
  return typeof value === "object" && value !== null && value instanceof File;
}