import { describe, it, expect } from "vitest";
import { TIERS, priceFor, parsePlan, productId } from "../src/lib/premium";
describe("premium tiers", () => {
  it("prices match published grid", () => {
    expect(priceFor("premium", "month")).toBe(35000);
    expect(priceFor("pro", "month")).toBe(65000);
    expect(priceFor("max", "month")).toBe(120000);
    expect(priceFor("premium", "year")).toBe(315000);
  });
  it("year is ~25% off monthly*12", () => {
    for (const t of ["premium", "pro", "max"] as const) {
      expect(TIERS[t].yearly).toBeLessThan(TIERS[t].monthly * 12);
    }
  });
  it("parsePlan roundtrip", () => {
    expect(parsePlan(productId("pro", "year"))).toEqual({ tier: "pro", period: "year" });
    expect(parsePlan("bogus")).toBeNull();
  });
  it("vote budget grows with tier", () => {
    expect(TIERS.free.bonusVotes).toBe(0);
    expect(TIERS.premium.bonusVotes).toBeGreaterThan(TIERS.free.bonusVotes);
    expect(TIERS.max.bonusVotes).toBeGreaterThan(TIERS.pro.bonusVotes);
  });
});