import { describe, it, expect } from "vitest";
import { diagExpectedSecret } from "../../../src/lib/security/diag-secret";
describe("diagExpectedSecret", () => {
  it("prefers GP_DIAG_SECRET over DIAG_SECRET", () => {
    expect(diagExpectedSecret({ GP_DIAG_SECRET: "gp", DIAG_SECRET: "old" })).toBe("gp");
  });
  it("falls back to DIAG_SECRET when GP empty", () => {
    expect(diagExpectedSecret({ GP_DIAG_SECRET: "  ", DIAG_SECRET: "old" })).toBe("old");
  });
  it("trims whitespace", () => {
    expect(diagExpectedSecret({ GP_DIAG_SECRET: " gp " })).toBe("gp");
  });
  it("returns empty string when neither set", () => {
    expect(diagExpectedSecret({})).toBe("");
  });
});
