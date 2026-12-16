import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import { eq } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { servers } from "../../packages/db/src/schema";
import { normalizeText, normalizeNullable, normalizeTags } from "../../src/lib/text/normalize";
import { safeMaxPlayers, safePlayerCount } from "../../src/lib/data/server-quality";
const apply =
  process.argv.includes("--apply") ||
  process.env.APPLY === "1" ||
  process.env.APPLY === "true";
function sameTags(a: unknown, b: string[]): boolean {
  const old = Array.isArray(a) ? a.map((x) => String(x)) : [];
  const next = b;
  if (old.length !== next.length) return false;
  for (let i = 0; i < old.length; i++) {
    if (old[i] !== next[i]) return false;
  }
  return true;
}
async function main() {
  const rows = await db.select().from(servers);
  let scanned = 0;
  let changed = 0;
  let updated = 0;
  const examples: string[] = [];
  for (const row of rows) {
    scanned++;
    const name = normalizeText(row.name ?? "server", 120) || "server";
    const map = normalizeNullable(row.map);
    const gameMode = normalizeNullable(row.gameMode);
    const tags = normalizeTags(row.tags ?? [], 8);
    const maxPlayers = safeMaxPlayers(row.maxPlayers);
    const currentPlayers = safePlayerCount(row.currentPlayers, maxPlayers);
    const nameChanged = String(row.name ?? "") !== name;
    const mapChanged = String(row.map ?? "") !== String(map ?? "");
    const gameModeChanged = String(row.gameMode ?? "") !== String(gameMode ?? "");
    const tagsChanged = !sameTags(row.tags, tags);
    const maxChanged = Number(row.maxPlayers ?? 0) !== maxPlayers;
    const playersChanged = Number(row.currentPlayers ?? 0) !== currentPlayers;
    if (!nameChanged && !mapChanged && !gameModeChanged && !tagsChanged && !maxChanged && !playersChanged) {
      continue;
    }
    changed++;
    if (examples.length < 25) {
      examples.push(
        "id=" + String(row.id) +
        " | address=" + String(row.address) + ":" + String(row.port) +
        " | oldName=" + JSON.stringify(row.name) +
        " | newName=" + JSON.stringify(name) +
        " | oldMap=" + JSON.stringify(row.map) +
        " | newMap=" + JSON.stringify(map) +
        " | oldMode=" + JSON.stringify(row.gameMode) +
        " | newMode=" + JSON.stringify(gameMode) +
        " | oldPlayers=" + String(row.currentPlayers) + "/" + String(row.maxPlayers) +
        " | newPlayers=" + String(currentPlayers) + "/" + String(maxPlayers)
      );
    }
    if (apply) {
      await db
        .update(servers)
        .set({
          name,
          map,
          gameMode,
          tags,
          maxPlayers,
          currentPlayers,
          updatedAt: new Date(),
        })
        .where(eq(servers.id, row.id));
      updated++;
    }
  }
  console.log("MODE: " + (apply ? "APPLY" : "DRY-RUN"));
  console.log("scanned=" + String(scanned));
  console.log("changed=" + String(changed));
  console.log("updated=" + String(updated));
  console.log("");
  console.log("Examples:");
  if (examples.length === 0) {
    console.log("none");
  } else {
    for (const example of examples) {
      console.log(example);
    }
  }
  if (!apply && changed > 0) {
    console.log("");
    console.log("Dry-run only. To apply run:");
    console.log("  pnpm tsx scripts/db/repair-server-text.ts --apply");
    console.log("or:");
    console.log("  $env:APPLY='1'; pnpm tsx scripts/db/repair-server-text.ts");
  }
}
main().catch((error) => {
  console.error("DB repair failed:", error);
  process.exit(1);
});