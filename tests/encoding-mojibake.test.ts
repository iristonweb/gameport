import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "..");
const DIRS = ["app", "src", "packages", "workers"];
const SIGNATURE = /[\u0402\u0403\u0409\u040A\u040B\u040F\u0452\u0459\u045A\u045C\u045B\u045F\u0404\u0405\u0406\u0407\u0408\u040E\u0454\u0455\u0456\u0457\u0458\u045E\u040D\u045D]/;

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".next") continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(full);
  }
  return out;
}

describe("encoding", () => {
  it("no double-encoded UTF-8 (mojibake) in source files", () => {
    const bad: string[] = [];
    for (const d of DIRS) {
      for (const f of walk(path.join(ROOT, d))) {
        const text = fs.readFileSync(f, "utf8");
        if (SIGNATURE.test(text)) bad.push(path.relative(ROOT, f));
      }
    }
    expect(bad).toEqual([]);
  });
});