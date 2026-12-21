import { describe, it, expect } from "vitest";
import { computeRating, RATING_WEIGHTS } from "../../src/lib/rating";
describe("canonical rating", () => {
  it("suspect servers always score zero", () => {
    expect(computeRating({ players: 100, maxPlayers: 100, votes7d: 100, uptime7d: 100, isVip: true, boostActive: true, suspect: true })).toBe(0);
  });
  it("full server with perfect uptime and votes reaches 100", () => {
    expect(computeRating({ players: 64, maxPlayers: 64, votes7d: 100, uptime7d: 100, isVip: false, boostActive: false, suspect: false })).toBe(100);
  });
  it("missing uptime history contributes zero, not a fabricated value", () => {
    const withHistory = computeRating({ players: 32, maxPlayers: 64, votes7d: 0, uptime7d: 100, suspect: false });
    const noHistory = computeRating({ players: 32, maxPlayers: 64, votes7d: 0, uptime7d: null, suspect: false });
    expect(withHistory).toBe(48);
    expect(noHistory).toBe(23);
  });
  it("bonus is capped at 20 even with vip plus boost", () => {
    const base = { players: 0, maxPlayers: 64, votes7d: 0, uptime7d: 0, suspect: false };
    expect(computeRating({ ...base, isVip: true, boostActive: true })).toBe(RATING_WEIGHTS.bonusCap);
  });
  it("impossible player counts are clamped to slots", () => {
    expect(computeRating({ players: 500, maxPlayers: 64, votes7d: 0, uptime7d: 0, suspect: false })).toBe(45);
  });
  it("zero slots never divides by zero", () => {
    expect(computeRating({ players: 10, maxPlayers: 0, votes7d: 0, uptime7d: 0, suspect: false })).toBe(45);
  });
});
