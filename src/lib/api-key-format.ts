export const API_KEY_PREFIX = "gp_live_";
export const API_KEY_RE = /^gp_live_[a-f0-9]+$/i;
export function extractApiKey(
  authorization: string | null | undefined,
  apiKeyHeader?: string | null | undefined
): string | null {
  const direct = typeof apiKeyHeader === "string" ? apiKeyHeader.trim() : "";
  if (API_KEY_RE.test(direct)) return direct;
  const auth = typeof authorization === "string" ? authorization.trim() : "";
  if (!auth) return null;
  const candidate = auth.startsWith("Bearer ") ? auth.slice(7).trim() : auth;
  if (API_KEY_RE.test(candidate)) return candidate;
  return null;
}
