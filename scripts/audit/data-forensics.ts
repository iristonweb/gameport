import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import fs from "node:fs";
import path from "node:path";
import { db } from "../../packages/db/src/client";
import { servers } from "../../packages/db/src/schema";
const REPLACEMENT_CHAR = /\uFFFD/;
const C1_CONTROL = /[\u0080-\u009F]/;
const LATIN_MOJIBAKE = /[\u00C2\u00C3\u00D0\u00D1\u00E2\u20AC]/;
const BOX_MOJIBAKE = /[\u2500-\u257F]/;
const CYRILLIC = /[\u0400-\u04FF]/;
const NUMERIC_MODE = /^\d{8,10}$/;
const IPV4_MODE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
interface Counters {
  total: number;
  withReplacementChar: number;
  withC1Control: number;
  withLatinMojibake: number;
  withBoxMojibake: number;
  repairableByLatin1: number;
  irreversible: number;
  cleanCyrillic: number;
  playersOverMax: number;
  zeroMaxPlayers: number;
  numericMode: number;
  nullMap: number;
  staleOver24h: number;
  rconPasswordPresent: number;
}
function emptyCounters(): Counters {
  return {
    total: 0,
    withReplacementChar: 0,
    withC1Control: 0,
    withLatinMojibake: 0,
    withBoxMojibake: 0,
    repairableByLatin1: 0,
    irreversible: 0,
    cleanCyrillic: 0,
    playersOverMax: 0,
    zeroMaxPlayers: 0,
    numericMode: 0,
    nullMap: 0,
    staleOver24h: 0,
    rconPasswordPresent: 0,
  };
}
function looksRepairable(value: string): boolean {
  if (REPLACEMENT_CHAR.test(value)) return false;
  try {
    const restored = Buffer.from(value, "latin1").toString("utf8");
    return CYRILLIC.test(restored) && !REPLACEMENT_CHAR.test(restored);
  } catch {
    return false;
  }
}
async function main(): Promise<void> {
  const rows = await db.select().from(servers);
  const counters = emptyCounters();
  const statusMap = new Map<string, number>();
  const ipMap = new Map<string, number>();
  const dupMap = new Map<string, number>();
  const samples: string[] = [];
  const now = Date.now();
  for (const row of rows) {
    counters.total += 1;
    const name = String(row.name ?? "");
    const mode = String(row.gameMode ?? "");
    const map = row.map == null ? "" : String(row.map);
    const players = Number(row.currentPlayers ?? 0);
    const maxPlayers = Number(row.maxPlayers ?? 0);
    if (REPLACEMENT_CHAR.test(name)) counters.withReplacementChar += 1;
    if (C1_CONTROL.test(name)) counters.withC1Control += 1;
    if (LATIN_MOJIBAKE.test(name)) counters.withLatinMojibake += 1;
    if (BOX_MOJIBAKE.test(name)) counters.withBoxMojibake += 1;
    const corrupted =
      REPLACEMENT_CHAR.test(name) ||
      C1_CONTROL.test(name) ||
      LATIN_MOJIBAKE.test(name) ||
      BOX_MOJIBAKE.test(name);
    if (corrupted) {
      const repairable = looksRepairable(name);
      if (repairable) counters.repairableByLatin1 += 1;
      else counters.irreversible += 1;
      if (samples.length < 20) {
        samples.push(
          JSON.stringify({
            id: String(row.id),
            address: String(row.address) + ":" + String(row.port),
            name,
            repairable,
          })
        );
      }
    } else if (CYRILLIC.test(name)) {
      counters.cleanCyrillic += 1;
    }
    if (maxPlayers <= 0) counters.zeroMaxPlayers += 1;
    if (maxPlayers > 0 && players > maxPlayers) counters.playersOverMax += 1;
    if (NUMERIC_MODE.test(mode) || IPV4_MODE.test(mode)) counters.numericMode += 1;
    if (!map) counters.nullMap += 1;
    const status = String(row.status ?? "unknown");
    statusMap.set(status, (statusMap.get(status) ?? 0) + 1);
    const address = String(row.address ?? "");
    ipMap.set(address, (ipMap.get(address) ?? 0) + 1);
    const dupKey = name + "@" + address;
    dupMap.set(dupKey, (dupMap.get(dupKey) ?? 0) + 1);
    const updatedAt = row.updatedAt instanceof Date ? row.updatedAt.getTime() : 0;
    if (updatedAt > 0 && now - updatedAt > 86_400_000) counters.staleOver24h += 1;
    const secret = row.rconPassword;
    if (typeof secret === "string" && secret.length > 0) counters.rconPasswordPresent += 1;
  }
  const topIps = [...ipMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);
  const topDupes = [...dupMap.entries()].filter((e) => e[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 15);
  const report = {
    generatedAt: new Date().toISOString(),
    counters,
    statusDistribution: Object.fromEntries(statusMap),
    topIps: topIps.map((e) => ({ address: e[0], servers: e[1] })),
    topDuplicateNamePerIp: topDupes.map((e) => ({ key: e[0], count: e[1] })),
    samples,
  };
  fs.mkdirSync(path.join(process.cwd(), "logs"), { recursive: true });
  fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), "logs", "data-forensics.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
  const lines: string[] = [];
  lines.push("# GAMEPORT Data Forensics (read-only)");
  lines.push("");
  lines.push("Generated: " + report.generatedAt);
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("|---|---|");
  for (const [key, value] of Object.entries(counters)) lines.push("| " + key + " | " + String(value) + " |");
  lines.push("");
  lines.push("## Verdict");
  lines.push("");
  if (counters.irreversible > 0) {
    lines.push("- IRREVERSIBLE: " + String(counters.irreversible) + " rows contain U+FFFD. Source bytes destroyed; text repair cannot restore them. Re-import via A2S required.");
  }
  if (counters.repairableByLatin1 > 0) {
    lines.push("- REPAIRABLE: " + String(counters.repairableByLatin1) + " rows can be fixed by scripts/db/repair-server-text.ts.");
  }
  lines.push("- players > maxPlayers: " + String(counters.playersOverMax));
  lines.push("- numeric/IP-like mode: " + String(counters.numericMode));
  lines.push("- rcon_password non-empty: " + String(counters.rconPasswordPresent));
  lines.push("");
  lines.push("## Status distribution");
  lines.push("");
  for (const [key, value] of Object.entries(report.statusDistribution)) lines.push("- " + key + ": " + String(value));
  lines.push("");
  lines.push("## Top IPs");
  lines.push("");
  for (const e of report.topIps) lines.push("- " + e.address + ": " + String(e.servers));
  lines.push("");
  lines.push("## Top duplicate name@ip");
  lines.push("");
  for (const e of report.topDuplicateNamePerIp) lines.push("- " + e.key + ": " + String(e.count));
  lines.push("");
  lines.push("## Samples");
  lines.push("");
  lines.push("```json");
  for (const s of samples) lines.push(s);
  lines.push("```");
  fs.writeFileSync(path.join(process.cwd(), "docs", "DATA-FORENSICS.md"), lines.join("\n") + "\n", "utf8");
  console.log("DATA FORENSICS");
  console.log(JSON.stringify(counters, null, 2));
}
main().catch((error: unknown) => {
  console.error("Forensics failed:", error);
  process.exit(1);
});