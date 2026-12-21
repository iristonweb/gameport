import { describe, it, expect } from "vitest";
import { extractApiKey } from "../../../src/lib/api-key-format";
describe("api key format", () => {
  it("accepts Bearer", () => {
    expect(extractApiKey("Bearer gp_live_0123456789abcdef", null)).toBe(
      "gp_live_0123456789abcdef"
    );
  });
  it("accepts X-Api-Key", () => {
    expect(extractApiKey(null, "gp_live_fedcba9876543210")).toBe(
      "gp_live_fedcba9876543210"
    );
  });
  it("accepts raw Authorization value", () => {
    expect(extractApiKey("gp_live_aaaaaaaaaaaaaaaa", null)).toBe(
      "gp_live_aaaaaaaaaaaaaaaa"
    );
  });
  it("rejects non-keys", () => {
    expect(extractApiKey("Bearer not-a-key", null)).toBeNull();
    expect(extractApiKey(null, "gp_test_123")).toBeNull();
    expect(extractApiKey("", "")).toBeNull();
  });
});
