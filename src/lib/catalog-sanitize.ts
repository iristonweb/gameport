import { normalizeText, normalizeNullable, normalizeTags } from './text/normalize';
import {
  safeMaxPlayers,
  safePlayerCount,
  safeNonNegativeInt,
  safePing,
  safeRating,
  deriveOnline,
} from './data/server-quality';
export function sanitizeCatalogRow<T extends Record<string, unknown>>(row: T): T {
  const out = { ...row } as Record<string, any>;
  out.name = normalizeText(out.name ?? 'server', 120) || 'server';
  if (typeof out.game === 'string') {
    out.game = normalizeText(out.game, 120);
  }
  if ('map' in out) {
    out.map = normalizeNullable(out.map);
  }
  if ('mode' in out) {
    out.mode = normalizeNullable(out.mode);
  }
  if ('gameMode' in out) {
    out.gameMode = normalizeNullable(out.gameMode);
  }
  if ('wipe' in out) {
    out.wipe = normalizeNullable(out.wipe);
  }
  if ('tags' in out) {
    out.tags = normalizeTags(out.tags, 8);
  }
  const maxPlayers = safeMaxPlayers(out.maxPlayers);
  out.maxPlayers = maxPlayers;
  const players = safePlayerCount(out.players ?? out.currentPlayers, maxPlayers);
  if ('players' in out) {
    out.players = players;
  }
  if ('currentPlayers' in out) {
    out.currentPlayers = players;
  }
  const online = deriveOnline(out.status, out.online);
  out.online = online;
  if ('status' in out) {
    out.status = online ? 'online' : 'offline';
  }
  if ('ping' in out) {
    out.ping = safePing(out.ping);
  }
  if ('votes' in out) {
    out.votes = safeNonNegativeInt(out.votes, 0);
  }
  if ('rating' in out) {
    out.rating = safeRating(out.rating);
  }
  return out as T;
}
export function sanitizeCatalogResponseRows(rows: unknown): unknown[] {
  if (Array.isArray(rows)) {
    return rows.map((row) => sanitizeCatalogRow(row as Record<string, unknown>));
  }
  if (rows && typeof rows === 'object') {
    const obj = rows as Record<string, unknown>;
    if (Array.isArray(obj.servers)) {
      obj.servers = obj.servers.map((row) => sanitizeCatalogRow(row as Record<string, unknown>));
      return obj.servers as unknown[];
    }
    if (Array.isArray(obj.data)) {
      obj.data = obj.data.map((row) => sanitizeCatalogRow(row as Record<string, unknown>));
      return obj.data as unknown[];
    }
  }
  return [];
}