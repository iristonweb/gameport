import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });
import fs from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { loadCatalog } from "../../src/lib/catalog";
import { normalizeText } from "../../src/lib/text/normalize";
const watchdog = setTimeout(() => { console.error("watchdog"); process.exit(3); }, 90_000);
function rowsOf(result: unknown): Record<string, unknown>[] {
  if (Array.isArray(result)) return result as Record<string, unknown>[];
  if (result && typeof result === "object" && "rows" in result) {
    const r = (result as { rows?: unknown }).rows;
    if (Array.isArray(r)) return r as Record<string, unknown>[];
  }
  return [];
}
const CASES: Array<{ label: string; input: string; expectCorrupt: boolean }> = [
  { label: "french-acute-real", input: "[FR] ADRP | RP M\u00C3\u00A9di\u00C3\u00A9val Francophone | DEV", expectCorrupt: true },
  { label: "bullet-real", input: "\u00E2\u20AC\u00A2Happy\u00C2\u00B7Hour\u00C2\u00B7Gaming\u00E2\u20AC\u00A2 Club", expectCorrupt: true },
  { label: "german-umlaut-real", input: "Jaa jaa... damit k\u251C\u00C2nnte man tolle Sachen machen", expectCorrupt: true },
  { label: "spanish-legit", input: "BAROTRAUMA ESPA\u00D1A - Libre - Votaci\u00F3n", expectCorrupt: false },
  { label: "decor-legit", input: "\u2770Eclipse Gaming\u2771 \u2503 DWURP\u2503 Open Beta", expectCorrupt: false },
  { label: "cyrillic-legit", input: "[RU] RUSTCOLA #2 SOLO |X2,KITS| \u0413\u041B\u041E\u0411\u0410\u041B \u0412\u0410\u0419\u041F 11.12", expectCorrupt: false },
  { label: "stylized-legit", input: "T\u042EP\u042F\u0413A CTPO\u0413O\u0413O PE\u0416\u0418MA \u26D3\uFE0F SGaming.RU", expectCorrupt: false },
  { label: "emoji-legit", input: "Test \u{1F680} server", expectCorrupt: false },
  { label: "cjk-legit", input: "\u4E2D\u6587\u670D\u52A1\u5668", expectCorrupt: false },
];
async function main(): Promise<void> {
  const L: string[] = [];
  L.push("# GAMEPORT catalog fix verification");
  L.push("");
  L.push("Generated: " + new Date().toISOString());
  L.push("");
  L.push("## 1. Normalizer on exact observed strings");
  L.push("");
  L.push("| case | expected corrupt | changed | result |");
  L.push("|---|---|---|---|");
  const details: string[] = [];
  for (const c of CASES) {
    const out = normalizeText(c.input, 160);
    const changed = out !== c.input;
    L.push("| " + c.label + " | " + String(c.expectCorrupt) + " | " + String(changed) + " | " + out.replace(/\|/g, "/") + " |");
    details.push(JSON.stringify({ case: c.label, input: c.input, output: out, changed }));
  }
  L.push("");
  L.push("```json");
  for (const d of details) L.push(d);
  L.push("```");
  L.push("");
  const farmRows = rowsOf(await db.execute(sql`
    SELECT address FROM servers GROUP BY address
    HAVING count(*) >= 20 AND count(DISTINCT current_players) <= 2`));
  const farms = new Set(farmRows.map((r) => String(r.address)));
  const { rows, tier, error } = await loadCatalog(500);
  let fromFarm = 0;
  let impossible = 0;
  let pingNull = 0;
  let fresh = 0;
  let zeroSlots = 0;
  const scoreBuckets = new Map<string, number>();
  for (const r of rows) {
    if (farms.has(r.address)) fromFarm += 1;
    if (r.maxPlayers > 0 && r.players > r.maxPlayers) impossible += 1;
    if (r.ping == null) pingNull += 1;
    if (r.fresh) fresh += 1;
    if (r.maxPlayers <= 0) zeroSlots += 1;
    const b = String(Math.floor(r.rating / 10) * 10);
    scoreBuckets.set(b, (scoreBuckets.get(b) ?? 0) + 1);
  }
  L.push("## 2. Catalog composition after fix");
  L.push("");
  L.push("tier=" + String(tier) + " error=" + String(error));
  L.push("");
  L.push("| metric | before | after |");
  L.push("|---|---|---|");
  L.push("| rows | 500 | " + String(rows.length) + " |");
  L.push("| from flat farm | 183 | " + String(fromFarm) + " |");
  L.push("| players > maxPlayers | 110 | " + String(impossible) + " |");
  L.push("| maxPlayers = 0 | present | " + String(zeroSlots) + " |");
  L.push("| ping null | 491 | " + String(pingNull) + " |");
  L.push("| fresh (<15m) | 0 | " + String(fresh) + " |");
  L.push("");
  L.push("### score buckets");
  L.push("");
  for (const [k, v] of [...scoreBuckets.entries()].sort()) L.push("- " + k + ": " + String(v));
  L.push("");
  L.push("### top 20 rows");
  L.push("");
  L.push("```json");
  for (const r of rows.slice(0, 20)) {
    L.push(JSON.stringify({
      name: r.name, game: r.game, endpoint: r.address + ":" + String(r.port),
      players: r.players, maxPlayers: r.maxPlayers, rating: r.rating,
      fresh: r.fresh, ping: r.ping, votes: r.votes,
    }));
  }
  L.push("```");
  L.push("");
  L.push("## 3. Verdict");
  L.push("");
  L.push("- farm exclusion working: " + String(fromFarm === 0));
  L.push("- player capping working: " + String(impossible === 0));
  L.push("- zero-slot exclusion working: " + String(zeroSlots === 0));
  L.push("- freshness still zero -> poller required: " + String(fresh === 0));
  fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), "docs", "CATALOG-FIX-VERIFY.md"), L.join("\n") + "\n", "utf8");
  console.log("rows=" + String(rows.length) + " farm=" + String(fromFarm) + " impossible=" + String(impossible) + " zeroSlots=" + String(zeroSlots) + " fresh=" + String(fresh) + " tier=" + String(tier));
}
main()
  .catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; })
  .finally(() => { clearTimeout(watchdog); });