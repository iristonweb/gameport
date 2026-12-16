import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });
import fs from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { normalizeText } from "../../src/lib/text/normalize";
const watchdog = setTimeout(() => { console.error("watchdog"); process.exit(3); }, 60_000);
function rowsOf(result: unknown): Record<string, unknown>[] {
  if (Array.isArray(result)) return result as Record<string, unknown>[];
  if (result && typeof result === "object" && "rows" in result) {
    const r = (result as { rows?: unknown }).rows;
    if (Array.isArray(r)) return r as Record<string, unknown>[];
  }
  return [];
}
async function main(): Promise<void> {
  const rows = rowsOf(await db.execute(sql`
    SELECT name FROM servers
    WHERE strpos(coalesce(name,''), chr(208)) > 0
       OR strpos(coalesce(name,''), chr(209)) > 0
       OR strpos(coalesce(name,''), chr(1043)) > 0
    LIMIT 60`));
  const out: string[] = [];
  let changed = 0;
  let cyrillicAfter = 0;
  for (const r of rows) {
    const original = typeof r.name === "string" ? r.name : "";
    const fixed = normalizeText(original, 160);
    if (fixed !== original) changed += 1;
    if (/[\u0400-\u04FF]/.test(fixed)) cyrillicAfter += 1;
    out.push(JSON.stringify({ original, normalized: fixed, changed: fixed !== original }));
  }
  const lines: string[] = [];
  lines.push("# Normalizer verification on real rows");
  lines.push("");
  lines.push("sample=" + String(rows.length) + " changed=" + String(changed) + " cyrillicAfter=" + String(cyrillicAfter));
  lines.push("");
  lines.push("```json");
  for (const o of out) lines.push(o);
  lines.push("```");
  fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), "docs", "NORMALIZE-VERIFY.md"), lines.join("\n") + "\n", "utf8");
  console.log("sample=" + String(rows.length) + " changed=" + String(changed) + " cyrillicAfter=" + String(cyrillicAfter));
}
main()
  .catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; })
  .finally(() => { clearTimeout(watchdog); });