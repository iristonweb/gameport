import { describe, it, expect } from "vitest";
import { isSuspectOnline } from "../../src/lib/rating";

describe("bot-farm detection", () => {
  it("flags impossible slot overflow", () => {
    expect(isSuspectOnline({ slug: "cs16", players: 79, maxPlayers: 32 })).toBe(true);
    expect(isSuspectOnline({ slug: "rust", players: 800, maxPlayers: 500 })).toBe(true);
  });

  it("flags engine-ceiling violations even without overflow", () => {
    expect(isSuspectOnline({ slug: "cs16", players: 46, maxPlayers: 32 })).toBe(true);
    expect(isSuspectOnline({ slug: "cs16", players: 45, maxPlayers: 32 })).toBe(true);
    expect(isSuspectOnline({ slug: "tf2", players: 40, maxPlayers: 40 })).toBe(true);
  });

  it("keeps legit reserved-slot servers clean", () => {
    expect(isSuspectOnline({ slug: "tf2", players: 27, maxPlayers: 24 })).toBe(false);
    expect(isSuspectOnline({ slug: "tf2", players: 25, maxPlayers: 24 })).toBe(false);
    expect(isSuspectOnline({ slug: "tf2", players: 32, maxPlayers: 32 })).toBe(false);
    expect(isSuspectOnline({ slug: "l4d2", players: 22, maxPlayers: 21 })).toBe(false);
    expect(isSuspectOnline({ slug: "nmrih", players: 9, maxPlayers: 9 })).toBe(false);
    expect(isSuspectOnline({ slug: "rust", players: 600, maxPlayers: 500 })).toBe(false);
  });

  it("falls back to a generic ceiling for unknown games", () => {
    expect(isSuspectOnline({ slug: "unknown", players: 300, maxPlayers: 0 })).toBe(true);
    expect(isSuspectOnline({ slug: "unknown", players: 200, maxPlayers: 0 })).toBe(false);
    expect(isSuspectOnline({ slug: null, players: 0, maxPlayers: 0 })).toBe(false);
  });
});
