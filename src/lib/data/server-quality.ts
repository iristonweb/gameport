export function safeMaxPlayers(value: unknown): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) {
    return 0;
  }
  return n;
}
export function safePlayerCount(players: unknown, maxPlayers: unknown): number {
  const max = safeMaxPlayers(maxPlayers);
  const p = Math.floor(Number(players));
  if (!Number.isFinite(p) || p < 0) {
    return 0;
  }
  if (max > 0 && p > max) {
    return max;
  }
  return p;
}
export function safeNonNegativeInt(value: unknown, fallback = 0): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) {
    return fallback;
  }
  return n;
}
export function safePing(value: unknown): number | null {
  if (value == null || value === '') {
    return null;
  }
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    return null;
  }
  return Math.floor(n);
}
export function safeRating(value: unknown): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) {
    return 0;
  }
  return Math.max(0, Math.min(100, n));
}
export function deriveOnline(status: unknown, online: unknown): boolean {
  if (typeof status === 'string') {
    return status.toLowerCase() === 'online';
  }
  if (typeof online === 'boolean') {
    return online;
  }
  return false;
}