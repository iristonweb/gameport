import { describe, it, expect } from "vitest";
import {
  extensionForMime,
  isAllowedMime,
  sanitizeKind,
  isAllowedSize,
  buildObjectKey,
  MAX_UPLOAD_BYTES,
} from "../../../src/lib/security/upload-policy";
describe("upload policy", () => {
  it("allows raster images and zip", () => {
    expect(extensionForMime("image/png")).toBe("png");
    expect(extensionForMime("image/jpeg")).toBe("jpg");
    expect(extensionForMime("image/webp")).toBe("webp");
    expect(extensionForMime("image/gif")).toBe("gif");
    expect(extensionForMime("application/zip")).toBe("zip");
  });
  it("rejects script-capable and unknown types", () => {
    expect(isAllowedMime("image/svg+xml")).toBe(false);
    expect(isAllowedMime("text/html")).toBe(false);
    expect(isAllowedMime("application/javascript")).toBe(false);
    expect(isAllowedMime("application/x-msdownload")).toBe(false);
    expect(isAllowedMime("")).toBe(false);
  });
  it("ignores user supplied filename entirely", () => {
    const key = buildObjectKey("logo", "png", 1700000000000, "abc123");
    expect(key).toBe("logo-1700000000000-abc123.png");
    expect(key.includes("..")).toBe(false);
  });
  it("sanitizes kind", () => {
    expect(sanitizeKind("logo")).toBe("logo");
    expect(sanitizeKind("  Banner  ")).toBe("banner");
    expect(sanitizeKind("../../etc")).toBeNull();
    expect(sanitizeKind("a".repeat(40))).toBeNull();
    expect(sanitizeKind("")).toBeNull();
  });
  it("enforces size bounds", () => {
    expect(isAllowedSize(1)).toBe(true);
    expect(isAllowedSize(MAX_UPLOAD_BYTES)).toBe(true);
    expect(isAllowedSize(MAX_UPLOAD_BYTES + 1)).toBe(false);
    expect(isAllowedSize(0)).toBe(false);
    expect(isAllowedSize(-1)).toBe(false);
  });
});