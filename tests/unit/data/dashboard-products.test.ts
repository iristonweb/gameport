import { describe, it, expect, vi, beforeEach } from "vitest";

const { execute, select } = vi.hoisted(() => ({ execute: vi.fn(), select: vi.fn() }));
vi.mock("../../../packages/db/src/client", () => ({ db: { execute, select } }));

import { getMyProducts } from "../../../src/lib/dashboard/data";

function sqlText(query: unknown): string {
  const chunks = (query as { queryChunks?: unknown[] }).queryChunks ?? [];
  return chunks
    .map((c) => {
      const v = (c as { value?: unknown }).value;
      return Array.isArray(v) ? v.join("") : "";
    })
    .join("");
}

function sqlParams(query: unknown): unknown[] {
  const chunks = (query as { queryChunks?: unknown[] }).queryChunks ?? [];
  const out: unknown[] = [];
  for (const c of chunks) {
    if (c !== null && typeof c === "object") {
      const v = (c as { value?: unknown }).value;
      if (v !== undefined && !Array.isArray(v)) out.push(v);
    } else {
      out.push(c);
    }
  }
  return out;
}

describe("getMyProducts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("issues one aggregate query scoped to the owner, never full-table selects", async () => {
    execute.mockResolvedValueOnce({ rows: [] });
    await getMyProducts("user-1");
    expect(execute).toHaveBeenCalledTimes(1);
    expect(select).not.toHaveBeenCalled();
    const text = sqlText(execute.mock.calls[0][0]);
    expect(text).toContain("JOIN servers");
    expect(text).toContain("JOIN projects");
    expect(text).toContain("p.owner_id");
    expect(sqlParams(execute.mock.calls[0][0])).toContain("user-1");
  });

  it("maps rows from the node-postgres result shape", async () => {
    execute.mockResolvedValueOnce({
      rows: [
        { id: "p1", name: "VIP", price: 199, category: "vip", available: true, server: "Rust #1" },
        { id: "p2", name: "Kit", price: 50, category: null, available: false, server: null },
      ],
    });
    const rows = await getMyProducts("user-1");
    expect(rows).toEqual([
      { id: "p1", name: "VIP", price: 199, category: "vip", available: true, server: "Rust #1" },
      { id: "p2", name: "Kit", price: 50, category: null, available: false, server: null },
    ]);
  });

  it("accepts the bare-array result shape", async () => {
    execute.mockResolvedValueOnce([
      { id: "p1", name: "VIP", price: 199, category: "vip", available: true, server: "Rust #1" },
    ]);
    const rows = await getMyProducts("user-1");
    expect(rows).toEqual([
      { id: "p1", name: "VIP", price: 199, category: "vip", available: true, server: "Rust #1" },
    ]);
  });

  it("returns an empty list when the owner has no products", async () => {
    execute.mockResolvedValueOnce({ rows: [] });
    expect(await getMyProducts("user-1")).toEqual([]);
  });

  it("returns null when the database fails", async () => {
    execute.mockRejectedValueOnce(new Error("db down"));
    expect(await getMyProducts("user-1")).toBeNull();
  });
});
