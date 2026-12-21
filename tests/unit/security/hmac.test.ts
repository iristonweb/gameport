import { describe, it, expect } from "vitest";
import { signHmac, verifyHmac, buildSignedPayload } from "../../../src/lib/security/hmac";
describe("hmac", () => {
  it("round-trips a signed payload", () => {
    const secret = "unit-secret";
    const payload = buildSignedPayload({ paymentId: "p1", amount: 19900 });
    const sig = signHmac(payload, secret);
    expect(verifyHmac(payload, sig, secret)).toBe(true);
  });
  it("rejects tampered payload", () => {
    const secret = "unit-secret";
    const payload = buildSignedPayload({ paymentId: "p1", amount: 19900 });
    const sig = signHmac(payload, secret);
    expect(verifyHmac(payload + "x", sig, secret)).toBe(false);
  });
  it("rejects wrong secret", () => {
    const payload = buildSignedPayload({ a: 1 });
    const sig = signHmac(payload, "left");
    expect(verifyHmac(payload, sig, "right")).toBe(false);
  });
  it("rejects malformed signature length", () => {
    expect(verifyHmac("x", "short", "secret")).toBe(false);
  });
});
