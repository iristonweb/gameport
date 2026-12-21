import { createHmac, timingSafeEqual } from "node:crypto";
export function signHmac(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}
export function verifyHmac(payload: string, signature: string, secret: string): boolean {
  const expected = signHmac(payload, secret);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
export function buildSignedPayload(
  parts: Record<string, unknown>,
  timestamp: number = Math.floor(Date.now() / 1000)
): string {
  return JSON.stringify({ ...parts, timestamp });
}
