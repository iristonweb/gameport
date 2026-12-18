import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Client } from "pg";
type Row = Record<string, any>;
const APPLY = process.env.APPLY === "true";
const CONFIRM = process.env.CONFIRM_FULL_MIGRATION === "MIGRATE_ALL_TO_SUPABASE";
const BATCH = Number(process.env.MIGRATION_BATCH ?? "500");
const EXPORT_ARCHIVE = process.env.EXPORT_ARCHIVE !== "false";
const MAX_ROWS_PER_TABLE = Number(process.env.MAX_ROWS_PER_TABLE ?? "200000");
if (APPLY && !CONFIRM) {
  console.log("APPLY_BLOCKED_NEED_CONFIRM_FULL_MIGRATION=MIGRATE_ALL_TO_SUPABASE");
  process.exit(2);
}
function normalizeUrl(value: string): string {
  const i = value.indexOf("?");
  if (i < 0) return value;
  const base = value.slice(0, i);
  const query = value.slice(i + 1);
  const parts = query.split("&").filter((p) => p.length > 0 && !/^sslmode=/i.test(p));
  return parts.length > 0 ? base + "?" + parts.join("&") : base;
}
function discoverNeonUrl(): string {
  const direct = (process.env.NEON_RESTORE_URL ?? process.env.__NEON_MIGRATION_URL__ ?? "").trim();
  if (direct) return direct;
  const candidates: string[] = [];
  const rootEnv = path.resolve(".env.local");
  if (fs.existsSync(rootEnv)) candidates.push(rootEnv);
  const backupsDir = path.resolve(".gameport-backups/env");
  if (fs.existsSync(backupsDir)) {
    try {
      for (const name of fs.readdirSync(backupsDir)) {
        candidates.push(path.join(backupsDir, name));
      }
    } catch {}
  }
  try {
    for (const name of fs.readdirSync(".")) {
      if (/^\.env.*backup/i.test(name) || /\.bak$/i.test(name) || /\.raw$/i.test(name)) {
        candidates.push(path.resolve(name));
      }
    }
  } catch {}
  const re = /postgres(?:ql)?:\/\/[^\s"'`]*neon\.tech[^\s"'`]*/;
  for (const file of candidates) {
    try {
      const txt = fs.readFileSync(file, "utf8");
      const m = re.exec(txt);
      if (m && m[0]) return m[0];
    } catch {}
  }
  return "";
}
async function getTables(client: Client): Promise<string[]> {
  const res = await client.query(
    `
      SELECT tablename
      FROM pg_tables
      WHERE schemaname = 'public'
        AND tablename NOT LIKE 'pg_%'
      ORDER BY tablename
    `
  );
  return res.rows.map((r: { tablename: string }) => String(r.tablename));
}
async function columnsOf(client: Client, table: string): Promise<string[]> {
  const res = await client.query(
    `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = $1
      ORDER BY ordinal_position
    `,
    [table]
  );
  return res.rows.map((r: { column_name: string }) => String(r.column_name));
}
async function tableExists(client: Client, table: string): Promise<boolean> {
  const res = await client.query(`SELECT to_regclass('public.${table}') AS r`);
  return Boolean(res.rows[0]?.r);
}
function quote(col: string): string {
  return '"' + col.replace(/"/g, '""') + '"';
}
function intersect(a: string[], b: Set<string>): string[] {
  return a.filter((x) => b.has(x));
}
function maskId(value: unknown): string {
  if (value == null) return "null";
  const s = String(value);
  if (s.length <= 8) return "***";
  return s.slice(0, 6) + "..." + s.slice(-3);
}
function extractSteam(value: unknown): string {
  if (value == null) return "";
  const m = /7656\d{11}/.exec(String(value));
  return m ? m[0] : "";
}
function sha16(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 32);
}
function cleanText(value: unknown, max = 160): string {
  if (value == null) return "";
  return String(value)
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}
function normRole(value: unknown): string {
  const s = cleanText(value, 40).toLowerCase();
  if (s === "owner") return "owner";
  if (s === "admin") return "admin";
  return "user";
}
function isSensitiveColumn(col: string): boolean {
  return /token|secret|password|key|rcon|auth|otp|2fa|credential|signature/i.test(col);
}
function maskSensitiveRow(row: Row): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = isSensitiveColumn(k) ? "***" : v;
  }
  return out;
}
function shouldUpdate(cur: unknown, next: unknown, col: string): boolean {
  if (next == null) return false;
  if (col === "role") {
    const curRole = String(cur ?? "").toLowerCase();
    if (curRole === "admin" || curRole === "owner") return false;
    return next != null;
  }
  const protective = new Set(["name", "image", "custom_image"]);
  if (protective.has(col)) {
    return (cur == null || cur === "") && next != null && next !== "";
  }
  if (cur == null || cur === "") return true;
  if (typeof cur === "boolean" && cur === false && next === true) return true;
  if (typeof cur === "number" && cur === 0 && typeof next === "number" && next !== 0) return true;
  return false;
}
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const archiveDir = path.resolve("logs/migration-archive", stamp, "neon");
if (EXPORT_ARCHIVE) {
  fs.mkdirSync(archiveDir, { recursive: true });
}
function archivePath(table: string): string {
  return path.join(archiveDir, `neon_public_${table}.jsonl`);
}
function appendArchive(table: string, rows: Row[]): void {
  if (!EXPORT_ARCHIVE) return;
  const file = archivePath(table);
  const lines = rows.map((r) => JSON.stringify(maskSensitiveRow(r))).join("\n");
  if (lines) {
    fs.appendFileSync(file, lines + "\n", "utf8");
  }
}
async function eachChunk(
  client: Client,
  table: string,
  batch: number,
  maxRows: number,
  fn: (rows: Row[]) => Promise<void>
): Promise<number> {
  let offset = 0;
  let total = 0;
  while (total < maxRows) {
    const remaining = maxRows - total;
    const take = Math.min(batch, remaining);
    const res = await client.query(
      `SELECT * FROM ${quote(table)} ORDER BY ctid LIMIT $1 OFFSET $2`,
      [take, offset]
    );
    const rows = res.rows as Row[];
    if (rows.length === 0) break;
    await fn(rows);
    total += rows.length;
    offset += rows.length;
    if (rows.length < take) break;
  }
  return total;
}
async function upsertCheckpoint(
  supa: Client,
  job: string,
  table: string,
  status: string,
  rows: number,
  lastKey: string | null,
  error: string | null
): Promise<void> {
  try {
    await supa.query(
      `
        INSERT INTO migration_checkpoints (job, table_name, status, rows_migrated, last_key, error, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, now())
        ON CONFLICT (job, table_name) DO UPDATE SET
          status = EXCLUDED.status,
          rows_migrated = EXCLUDED.rows_migrated,
          last_key = EXCLUDED.last_key,
          error = EXCLUDED.error,
          updated_at = now()
      `,
      [job, table, status, rows, lastKey, error]
    );
  } catch {}
}
async function migrateUsers(neon: Client, supa: Client): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!(await tableExists(neon, "users"))) {
    console.log("NEON_USERS_MISSING");
    return map;
  }
  if (!(await tableExists(supa, "users"))) {
    console.log("SUPABASE_USERS_MISSING");
    return map;
  }
  const neonCols = await columnsOf(neon, "users");
  const supaCols = await columnsOf(supa, "users");
  const supaSet = new Set(supaCols);
  const common = intersect(neonCols, supaSet);
  const neonSteamCol = ["steam_id", "steamid", "steam_identifier"].find((c) => neonCols.includes(c));
  const neonEmailCol = neonCols.includes("email") ? "email" : null;
  const supaSteamCol = ["steam_id", "steamid", "steam_identifier"].find((c) => supaSet.has(c));
  const supaEmailCol = supaSet.has("email") ? "email" : null;
  let processed = 0;
  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  let failed = 0;
  await eachChunk(neon, "users", BATCH, MAX_ROWS_PER_TABLE, async (rows) => {
    appendArchive("users", rows);
    for (const row of rows) {
      processed++;
      const oldId = String(row["id"] ?? "");
      if (!oldId) {
        skipped++;
        continue;
      }
      const steam = neonSteamCol ? extractSteam(row[neonSteamCol]) : "";
      const email = neonEmailCol ? cleanText(row[neonEmailCol], 250).toLowerCase() : "";
      const deterministic = steam
        ? `steam:${steam}`
        : email
          ? `email:${sha16(email)}`
          : `legacy:${oldId}`;
      const payload: Row = { id: deterministic };
      for (const col of common) {
        if (col === "id") continue;
        if (row[col] !== undefined && row[col] !== null) payload[col] = row[col];
      }
      if (supaSet.has("role")) payload.role = normRole(row["role"]);
      if (supaSteamCol && steam) payload[supaSteamCol] = steam;
      if (supaEmailCol && email) payload[supaEmailCol] = email;
      try {
        const whereParts: string[] = [];
        const params: any[] = [];
        whereParts.push(`${quote("id")}=$1`);
        params.push(deterministic);
        if (supaSteamCol && steam) {
          whereParts.push(`${quote(supaSteamCol)}=$${params.length + 1}`);
          params.push(steam);
        }
        if (supaEmailCol && email) {
          whereParts.push(`${quote(supaEmailCol)}=$${params.length + 1}`);
          params.push(email);
        }
        const ex = await supa.query(
          `SELECT * FROM users WHERE ${whereParts.join(" OR ")} LIMIT 1`,
          params
        );
        const existing = ex.rows[0] as Row | undefined;
        if (existing) {
          const finalId = String(existing["id"] ?? deterministic);
          map.set(oldId, finalId);
          if (!APPLY) {
            updated++;
            continue;
          }
          const updates: Row = {};
          for (const [col, val] of Object.entries(payload)) {
            if (col === "id") continue;
            if (shouldUpdate(existing[col], val, col)) {
              updates[col] = val;
            }
          }
          if (Object.keys(updates).length === 0) {
            skipped++;
            continue;
          }
          const setCols = Object.keys(updates);
          const setVals = setCols.map((c) => updates[c]);
          const params2 = [...setVals, finalId];
          await supa.query(
            `UPDATE users SET ${setCols.map((c, i) => `${quote(c)}=$${i + 1}`).join(", ")} WHERE ${quote("id")}=$${params2.length}`,
            params2
          );
          updated++;
        } else {
          map.set(oldId, deterministic);
          if (!APPLY) {
            inserted++;
            continue;
          }
          const cols = Object.keys(payload).filter((c) => supaSet.has(c));
          const values = cols.map((c) => payload[c]);
          await supa.query(
            `INSERT INTO users (${cols.map(quote).join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")}) ON CONFLICT DO NOTHING`,
            values
          );
          inserted++;
        }
      } catch (e) {
        failed++;
        console.log("USER_FAIL old=" + maskId(oldId) + " err=" + String((e as Error).message).slice(0, 140));
      }
    }
  });
  console.log(
    "USERS processed=" + processed +
    " inserted=" + inserted +
    " updated=" + updated +
    " skipped=" + skipped +
    " failed=" + failed +
    " mapped=" + map.size
  );
  await upsertCheckpoint(supa, "neon-full", "users", APPLY ? "applied" : "dry_run", processed, null, null);
  return map;
}
async function migrateGames(neon: Client, supa: Client): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!(await tableExists(neon, "games")) || !(await tableExists(supa, "games"))) {
    console.log("GAMES_TABLE_MISSING_EITHER_SIDE");
    return map;
  }
  const neonCols = await columnsOf(neon, "games");
  const supaCols = await columnsOf(supa, "games");
  const supaSet = new Set(supaCols);
  const common = intersect(neonCols, supaSet);
  const neonSlugCol = neonCols.includes("slug") ? "slug" : null;
  const neonNameCol = neonCols.includes("name") ? "name" : null;
  const supaSlugCol = supaSet.has("slug") ? "slug" : null;
  const supaNameCol = supaSet.has("name") ? "name" : null;
  let processed = 0;
  let matched = 0;
  let inserted = 0;
  let failed = 0;
  await eachChunk(neon, "games", BATCH, MAX_ROWS_PER_TABLE, async (rows) => {
    appendArchive("games", rows);
    for (const row of rows) {
      processed++;
      const oldId = String(row["id"] ?? "");
      if (!oldId) continue;
      const slug = neonSlugCol ? cleanText(row[neonSlugCol], 120).toLowerCase() : "";
      const name = neonNameCol ? cleanText(row[neonNameCol], 120).toLowerCase() : "";
      let supaId: string | null = null;
      try {
        if (supaSlugCol && slug) {
          const r = await supa.query(
            `SELECT id FROM games WHERE lower(${quote(supaSlugCol)}) = $1 LIMIT 1`,
            [slug]
          );
          supaId = r.rows[0]?.id ? String(r.rows[0].id) : null;
        }
        if (!supaId && supaNameCol && name) {
          const r = await supa.query(
            `SELECT id FROM games WHERE lower(${quote(supaNameCol)}) = $1 LIMIT 1`,
            [name]
          );
          supaId = r.rows[0]?.id ? String(r.rows[0].id) : null;
        }
        if (supaId) {
          map.set(oldId, supaId);
          matched++;
          continue;
        }
        if (!APPLY) {
          map.set(oldId, `planned:${oldId}`);
          inserted++;
          continue;
        }
        const payload: Row = {};
        for (const col of common) {
          if (col === "id") continue;
          if (row[col] !== undefined && row[col] !== null) payload[col] = row[col];
        }
        if (supaSet.has("id")) {
          payload.id = supaSet.has("slug") && slug ? crypto.randomUUID() : String(row["id"] ?? crypto.randomUUID());
        }
        const cols = Object.keys(payload).filter((c) => supaSet.has(c));
        const values = cols.map((c) => payload[c]);
        const ins = await supa.query(
          `INSERT INTO games (${cols.map(quote).join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")}) ON CONFLICT DO NOTHING RETURNING id`,
          values
        );
        if (ins.rows[0]?.id) {
          map.set(oldId, String(ins.rows[0].id));
          inserted++;
        } else {
          const bySlug = supaSlugCol && slug
            ? await supa.query(`SELECT id FROM games WHERE lower(${quote(supaSlugCol)}) = $1 LIMIT 1`, [slug])
            : null;
          const byName = supaNameCol && name
            ? await supa.query(`SELECT id FROM games WHERE lower(${quote(supaNameCol)}) = $1 LIMIT 1`, [name])
            : null;
          const found = bySlug?.rows[0]?.id ?? byName?.rows[0]?.id;
          if (found) {
            map.set(oldId, String(found));
            matched++;
          } else {
            failed++;
          }
        }
      } catch (e) {
        failed++;
        console.log("GAME_FAIL old=" + maskId(oldId) + " err=" + String((e as Error).message).slice(0, 140));
      }
    }
  });
  console.log("GAMES processed=" + processed + " matched=" + matched + " inserted=" + inserted + " failed=" + failed + " mapped=" + map.size);
  await upsertCheckpoint(supa, "neon-full", "games", APPLY ? "applied" : "dry_run", processed, null, null);
  return map;
}
async function migrateAccounts(neon: Client, supa: Client, userMap: Map<string, string>): Promise<void> {
  if (!(await tableExists(neon, "accounts")) || !(await tableExists(supa, "accounts"))) {
    console.log("ACCOUNTS_TABLE_MISSING_EITHER_SIDE");
    return;
  }
  const neonCols = await columnsOf(neon, "accounts");
  const supaCols = await columnsOf(supa, "accounts");
  const supaSet = new Set(supaCols);
  const safeCommon = intersect(neonCols, supaSet).filter((c) => !isSensitiveColumn(c));
  const neonUserIdCol = ["user_id", "userId"].find((c) => neonCols.includes(c));
  const supaUserIdCol = ["user_id", "userId"].find((c) => supaSet.has(c));
  let processed = 0;
  let inserted = 0;
  let skipped = 0;
  let failed = 0;
  await eachChunk(neon, "accounts", BATCH, MAX_ROWS_PER_TABLE, async (rows) => {
    appendArchive("accounts", rows);
    for (const row of rows) {
      processed++;
      const oldUserId = neonUserIdCol ? String(row[neonUserIdCol] ?? "") : "";
      const newUserId = oldUserId ? userMap.get(oldUserId) : null;
      if (!newUserId) {
        skipped++;
        continue;
      }
      if (!APPLY) {
        inserted++;
        continue;
      }
      try {
        const payload: Row = {};
        for (const col of safeCommon) {
          if (col === (neonUserIdCol ?? "")) continue;
          if (row[col] !== undefined && row[col] !== null) payload[col] = row[col];
        }
        if (supaUserIdCol) payload[supaUserIdCol] = newUserId;
        const cols = Object.keys(payload).filter((c) => supaSet.has(c));
        const values = cols.map((c) => payload[c]);
        await supa.query(
          `INSERT INTO accounts (${cols.map(quote).join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")}) ON CONFLICT DO NOTHING`,
          values
        );
        inserted++;
      } catch (e) {
        failed++;
        console.log("ACCOUNT_FAIL err=" + String((e as Error).message).slice(0, 140));
      }
    }
  });
  console.log("ACCOUNTS processed=" + processed + " inserted=" + inserted + " skipped=" + skipped + " failed=" + failed);
  console.log("ACCOUNTS_TOKENS_SKIPPED_BY_SECURITY=true");
  await upsertCheckpoint(supa, "neon-full", "accounts", APPLY ? "applied" : "dry_run", processed, null, null);
}
async function migrateServers(neon: Client, supa: Client, gameMap: Map<string, string>): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!(await tableExists(neon, "servers")) || !(await tableExists(supa, "servers"))) {
    console.log("SERVERS_TABLE_MISSING_EITHER_SIDE");
    return map;
  }
  const neonCols = await columnsOf(neon, "servers");
  const supaCols = await columnsOf(supa, "servers");
  const supaSet = new Set(supaCols);
  const common = intersect(neonCols, supaSet);
  const neonGameCol = ["game_id", "gameId"].find((c) => neonCols.includes(c));
  const supaGameCol = ["game_id", "gameId"].find((c) => supaSet.has(c));
  let processed = 0;
  let inserted = 0;
  let skipped = 0;
  let failed = 0;
  await eachChunk(neon, "servers", BATCH, MAX_ROWS_PER_TABLE, async (rows) => {
    appendArchive("servers", rows);
    for (const row of rows) {
      processed++;
      const oldId = String(row["id"] ?? "");
      if (!oldId) {
        skipped++;
        continue;
      }
      const oldGameId = neonGameCol ? String(row[neonGameCol] ?? "") : "";
      const newGameId = oldGameId ? gameMap.get(oldGameId) : null;
      if (neonGameCol && oldGameId && !newGameId) {
        skipped++;
        continue;
      }
      const payload: Row = {};
      for (const col of common) {
        if (col === "id") continue;
        if (col === (neonGameCol ?? "")) continue;
        if (row[col] !== undefined && row[col] !== null) payload[col] = row[col];
      }
      if (supaSet.has("id")) payload.id = oldId;
      if (supaGameCol && newGameId) payload[supaGameCol] = newGameId;
      map.set(oldId, oldId);
      if (!APPLY) {
        inserted++;
        continue;
      }
      try {
        const cols = Object.keys(payload).filter((c) => supaSet.has(c));
        const values = cols.map((c) => payload[c]);
        const ins = await supa.query(
          `INSERT INTO servers (${cols.map(quote).join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")}) ON CONFLICT DO NOTHING RETURNING id`,
          values
        );
        if (ins.rows[0]?.id) {
          map.set(oldId, String(ins.rows[0].id));
          inserted++;
        } else {
          const ex = await supa.query(`SELECT id FROM servers WHERE id = $1 LIMIT 1`, [oldId]);
          if (ex.rows[0]?.id) {
            map.set(oldId, String(ex.rows[0].id));
            skipped++;
          } else {
            failed++;
          }
        }
      } catch (e) {
        failed++;
        console.log("SERVER_FAIL old=" + maskId(oldId) + " err=" + String((e as Error).message).slice(0, 140));
      }
    }
  });
  console.log("SERVERS processed=" + processed + " inserted=" + inserted + " skipped=" + skipped + " failed=" + failed + " mapped=" + map.size);
  await upsertCheckpoint(supa, "neon-full", "servers", APPLY ? "applied" : "dry_run", processed, null, null);
  return map;
}
const USER_REF_COLS = new Set(["user_id", "userId", "owner_id", "member_id", "author_id", "seller_id", "buyer_id", "referrer_id"]);
const GAME_REF_COLS = new Set(["game_id", "gameId"]);
const SERVER_REF_COLS = new Set(["server_id", "serverId"]);
async function migrateGenericTable(
  neon: Client,
  supa: Client,
  table: string,
  userMap: Map<string, string>,
  gameMap: Map<string, string>,
  serverMap: Map<string, string>
): Promise<void> {
  if (!(await tableExists(neon, table))) return;
  if (!(await tableExists(supa, table))) {
    await eachChunk(neon, table, BATCH, MAX_ROWS_PER_TABLE, async (rows) => {
      appendArchive(table, rows);
    });
    console.log(table + "_MISSING_IN_SUPABASE archived_only=true");
    await upsertCheckpoint(supa, "neon-full", table, "archived_only", 0, null, "missing_in_supabase");
    return;
  }
  const neonCols = await columnsOf(neon, table);
  const supaCols = await columnsOf(supa, table);
  const supaSet = new Set(supaCols);
  const common = intersect(neonCols, supaSet).filter((c) => !isSensitiveColumn(c));
  if (common.length === 0) {
    await eachChunk(neon, table, BATCH, MAX_ROWS_PER_TABLE, async (rows) => {
      appendArchive(table, rows);
    });
    console.log(table + "_NO_COMMON_COLUMNS archived_only=true");
    await upsertCheckpoint(supa, "neon-full", table, "archived_only", 0, null, "no_common_columns");
    return;
  }
  let processed = 0;
  let inserted = 0;
  let skipped = 0;
  let failed = 0;
  await eachChunk(neon, table, BATCH, MAX_ROWS_PER_TABLE, async (rows) => {
    appendArchive(table, rows);
    for (const row of rows) {
      processed++;
      const payload: Row = {};
      for (const col of common) {
        let val = row[col];
        if (USER_REF_COLS.has(col)) {
          const mapped = userMap.get(String(val ?? ""));
          if (mapped) val = mapped;
          else if (val != null) {
            skipped++;
            continue;
          }
        }
        if (GAME_REF_COLS.has(col)) {
          const mapped = gameMap.get(String(val ?? ""));
          if (mapped) val = mapped;
          else if (val != null) {
            skipped++;
            continue;
          }
        }
        if (SERVER_REF_COLS.has(col)) {
          const mapped = serverMap.get(String(val ?? ""));
          if (mapped) val = mapped;
          else if (val != null) {
            skipped++;
            continue;
          }
        }
        if (val !== undefined && val !== null) payload[col] = val;
      }
      if (!APPLY) {
        inserted++;
        continue;
      }
      try {
        const cols = Object.keys(payload).filter((c) => supaSet.has(c));
        if (cols.length === 0) {
          skipped++;
          continue;
        }
        const values = cols.map((c) => payload[c]);
        await supa.query(
          `INSERT INTO ${quote(table)} (${cols.map(quote).join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")}) ON CONFLICT DO NOTHING`,
          values
        );
        inserted++;
      } catch (e) {
        failed++;
        if (failed <= 10) {
          console.log(table + "_ROW_FAIL err=" + String((e as Error).message).slice(0, 140));
        }
      }
    }
  });
  console.log(table + " processed=" + processed + " inserted=" + inserted + " skipped=" + skipped + " failed=" + failed);
  await upsertCheckpoint(supa, "neon-full", table, APPLY ? "applied" : "dry_run", processed, null, null);
}
async function main(): Promise<void> {
  const neonRaw = discoverNeonUrl();
  const supaRaw = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "").trim();
  if (!neonRaw) {
    console.log("NO_NEON_URL");
    return;
  }
  if (!supaRaw) {
    console.log("NO_SUPABASE_URL");
    process.exit(1);
  }
  const neon = new Client({
    connectionString: normalizeUrl(neonRaw),
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });
  const supa = new Client({
    connectionString: normalizeUrl(supaRaw),
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });
  try {
    await neon.connect();
    await neon.query("SELECT 1");
  } catch (e) {
    const msg = String((e as Error).message).replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2").slice(0, 160);
    console.log("NEON_LOCKED=" + msg);
    console.log("RECOVERY_PATH=upgrade_neon_now OR wait_transfer_reset OR provide_NEON_RESTORE_URL_of_correct_project");
    return;
  }
  await supa.connect();
  console.log("MODE=" + (APPLY ? "APPLY" : "DRY_RUN"));
  console.log("ARCHIVE_DIR=" + (EXPORT_ARCHIVE ? archiveDir.replace(process.cwd(), ".") : "disabled"));
  const neonTables = await getTables(neon);
  const supaTables = new Set(await getTables(supa));
  console.log("NEON_TABLES=" + neonTables.length);
  console.log("SUPABASE_TABLES=" + supaTables.size);
  const userMap = await migrateUsers(neon, supa);
  const gameMap = await migrateGames(neon, supa);
  await migrateAccounts(neon, supa, userMap);
  const serverMap = await migrateServers(neon, supa, gameMap);
  const skip = new Set([
    "users",
    "games",
    "accounts",
    "servers",
    "sessions",
    "verification_tokens",
    "home_stats_cache",
    "game_catalog_cache",
    "server_catalog_cache",
    "migration_checkpoints",
    "migration_audit",
    "worker_runs",
  ]);
  const priority = [
    "projects",
    "server_status_snapshots",
    "shop_products",
    "shop_orders",
    "transactions",
    "tickets",
    "promo_codes",
    "giveaways",
    "giveaway_entries",
    "blog_posts",
    "vote_history",
    "social_bonus_grants",
  ];
  const ordered = [
    ...priority.filter((t) => neonTables.includes(t) && !skip.has(t)),
    ...neonTables.filter((t) => !skip.has(t) && !priority.includes(t)),
  ];
  for (const table of ordered) {
    await migrateGenericTable(neon, supa, table, userMap, gameMap, serverMap);
  }
  console.log("");
  console.log("--- Validation counts ---");
  for (const table of ["users", "accounts", "games", "servers", "projects", "transactions", "shop_orders", "tickets"]) {
    try {
      if (!(await tableExists(neon, table))) {
        console.log(table + "_neon=missing");
        continue;
      }
      if (!(await tableExists(supa, table))) {
        console.log(table + "_supa=missing");
        continue;
      }
      const n = await neon.query(`SELECT COUNT(*)::int AS n FROM ${quote(table)}`);
      const s = await supa.query(`SELECT COUNT(*)::int AS n FROM ${quote(table)}`);
      console.log(table + " neon=" + String(n.rows[0]?.n ?? 0) + " supabase=" + String(s.rows[0]?.n ?? 0));
    } catch (e) {
      console.log(table + "_validation_error=" + String((e as Error).message).slice(0, 100));
    }
  }
  console.log("");
  console.log("MAPPING_USERS=" + userMap.size);
  console.log("MAPPING_GAMES=" + gameMap.size);
  console.log("MAPPING_SERVERS=" + serverMap.size);
  console.log("SESSIONS_SKIPPED_BY_SECURITY=true");
  console.log("VERIFICATION_TOKENS_SKIPPED_BY_SECURITY=true");
  console.log("ACCOUNT_TOKENS_SKIPPED_BY_SECURITY=true");
  await neon.end();
  await supa.end();
}
main().catch((e: unknown) => {
  const msg = e instanceof Error ? e.message : String(e);
  console.error("NEON_FULL_MIGRATION_FAIL=" + msg.replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2").slice(0, 220));
  process.exitCode = 1;
});