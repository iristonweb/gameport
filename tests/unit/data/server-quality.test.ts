import { describe, it, expect } from 'vitest';
import {
  safeMaxPlayers,
  safePlayerCount,
  safePing,
  safeRating,
  deriveOnline,
} from '../../../src/lib/data/server-quality';
describe('server quality helpers', () => {
  it('caps impossible player counts', () => {
    expect(safePlayerCount(86, 32)).toBe(32);
    expect(safePlayerCount(83, 64)).toBe(64);
    expect(safePlayerCount(-5, 64)).toBe(0);
    expect(safePlayerCount('70', '80')).toBe(70);
  });
  it('normalizes max players', () => {
    expect(safeMaxPlayers(32)).toBe(32);
    expect(safeMaxPlayers('64')).toBe(64);
    expect(safeMaxPlayers(null)).toBe(0);
    expect(safeMaxPlayers(-1)).toBe(0);
  });
  it('normalizes ping and rating', () => {
    expect(safePing(86)).toBe(86);
    expect(safePing(null)).toBeNull();
    expect(safePing(undefined)).toBeNull();
    expect(safePing('')).toBeNull();
    expect(safePing(-1)).toBeNull();
    expect(safeRating(150)).toBe(100);
    expect(safeRating(-10)).toBe(0);
  });
  it('derives online from status first', () => {
    expect(deriveOnline('online', false)).toBe(true);
    expect(deriveOnline('offline', true)).toBe(false);
    expect(deriveOnline(undefined, true)).toBe(true);
  });
});