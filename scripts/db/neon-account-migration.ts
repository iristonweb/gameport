import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Client } from "pg";
type Row = Record<string, any>;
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
    try { for (const name of fs.readdirSync(backupsDir)) candidates.push(path.join(backupsDir, name)); } catch {}
  }
  try {
    for (const name of fs.readdirSync(".")) {
      if (/^\.env.*backup/i.test(name) || /\.bak$/i.test(name) || /\.raw$/i.test(name)) candidates.push(path.resolve(name));
    }
  } catch {}
  const re = /postgres(?:ql)?:\/\/[^:\s]+:[^@\s]+@[^:/\s]*neon\.tech[^\s"'`]*/;
  for (const file of candidates) {
    try {
      const txt = fs.readFileSync(file, "utf8");
      const m = re.exec(txt);
      if (m && m[0]) return m[0];
    } catch {}
  }
  return "";
}
async function columnsOf(client: Client, table: string): Promise<Set<string>> {
  const res = await client.query(
    `SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`,
    [table]
  );
  return new Set(res.rows.map((r: { column_name: string }) => String(r.column_name)));
}
async function tableExists(client: Client, table: string): Promise<boolean> {
  const res = await client.query(`SELECT to_regclass('public.${table}') AS r`);
  return Boolean(res.rows[0]?.r);
}
function pick(cols: Set<string>, candidates: string[]): string | null {
  for (const c of candidates) if (cols.has(c)) return c;
  return null;
}
function quote(col: string): string { return '"' + col.replace(/"/g, '""') + '"'; }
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
  return String(value).replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
const PROTECTIVE = new Set(["name", "image", "custom_image"]);
const RELATED_TABLES = ["transactions", "shop_orders", "tickets", "vote_history", "social_bonus_grants", "giveaway_entries", "projects"];
async function main(): Promise<void> {
  const apply = process.env.APPLY === "true";
  const confirm = process.env.CONFIRM_ACCOUNT_MIGRATION === "RESTORE_ACCOUNTS";
  const migrateUserTables = process.env.MIGRATE_USER_TABLES === "true";
  const maxUsers = Number(process.env.MAX_USERS ?? "100000");
  if (apply && !confirm) {
    console.log("APPLY_BLOCKED_NEED_CONFIRM_ACCOUNT_MIGRATION=RESTORE_ACCOUNTS");
    process.exit(2);
  }
  const neonRaw = discoverNeonUrl();
  const supaRaw = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "").trim();
  if (!neonRaw) { console.log("NO_NEON_URL"); process.exit(0); }
  if (!supaRaw) { console.log("NO_SUPABASE_URL"); process.exit(1); }
  const neon = new Client({ connectionString: normalizeUrl(neonRaw), ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  const supa = new Client({ connectionString: normalizeUrl(supaRaw), ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  try {
    await neon.connect();
    await neon.query("SELECT 1");
  } catch (e) {
    console.log("NEON_CONNECT_FAIL=" + String((e as Error).message).replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2").slice(0, 160));
    console.log("RECOVERY_PATH=upgrade_neon_now OR wait_transfer_reset OR provide_NEON_RESTORE_URL_of_correct_project");
    process.exit(3);
  }
  await supa.connect();
  if (!(await tableExists(neon, "users")) || !(await tableExists(supa, "users"))) {
    console.log("USERS_TABLE_MISSING_EITHER_SIDE");
    await neon.end(); await supa.end(); process.exit(4);
  }
  const neonSet = await columnsOf(neon, "users");
  const supaSet = await columnsOf(supa, "users");
  const common = Array.from(neonSet).filter((c) => supaSet.has(c));
  const neonPass = pick(neonSet, ["password_hash", "passwordHash", "hashed_password", "password"]);
  const supaPass = pick(supaSet, ["password_hash", "passwordHash", "hashed_password"]);
  if (neonPass && !supaPass) {
    console.log("PASSWORD_HASH_TARGET_MISSING=local_email_users_will_need_password_reset");
  }
  const selectCols = common.length > 0 ? common : Array.from(neonSet);
  const usersRes = await neon.query(
    `SELECT ${selectCols.map(quote).join(", ")} FROM users ORDER BY ${quote("id")} LIMIT $1`,
    [Number.isFinite(maxUsers) && maxUsers > 0 ? maxUsers : 100000]
  );
  const rows = usersRes.rows as Row[];
  console.log("MODE=" + (apply ? "APPLY" : "DRY_RUN"));
  console.log("NEON_USERS_ROWS=" + String(rows.length));
  console.log("COMMON_USER_COLUMNS=" + common.join(","));
  const mapping = new Map<string, string>();
  let plannedInsert = 0, plannedUpdate = 0, inserted = 0, updated = 0, skipped = 0, failed = 0;
  for (const row of rows) {
    const oldId = String(row["id"] ?? "");
    if (!oldId) { skipped++; continue; }
    const steam = extractSteam(row["steam_id"]);
    const email = cleanText(row["email"], 250).toLowerCase();
    const deterministic = steam ? `steam:${steam}` : email ? `email:${sha16(email)}` : `legacy:${oldId}`;
    const payload: Row = { id: deterministic };
    for (const c of common) { if (c !== "id") payload[c] = row[c]; }
    if (!apply) {
      const whereParts: string[] = [];
      const params: any[] = [];
      whereParts.push(`${quote("id")}=$1`); params.push(deterministic);
      if (common.includes("steam_id") && steam) { whereParts.push(`${quote("steam_id")}=$${params.length + 1}`); params.push(steam); }
      if (common.includes("email") && email) { whereParts.push(`${quote("email")}=$${params.length + 1}`); params.push(email); }
      const ex = await supa.query(`SELECT id, role FROM users WHERE ${whereParts.join(" OR ")} LIMIT 1`, params);
      if (ex.rowCount && ex.rowCount > 0) { plannedUpdate++; mapping.set(oldId, String(ex.rows[0].id)); }
      else { plannedInsert++; mapping.set(oldId, deterministic); }
      continue;
    }
    try {
      const whereParts: string[] = [];
      const params: any[] = [];
      whereParts.push(`${quote("id")}=$1`); params.push(deterministic);
      if (common.includes("steam_id") && steam) { whereParts.push(`${quote("steam_id")}=$${params.length + 1}`); params.push(steam); }
      if (common.includes("email") && email) { whereParts.push(`${quote("email")}=$${params.length + 1}`); params.push(email); }
      const ex = await supa.query(`SELECT * FROM users WHERE ${whereParts.join(" OR ")} LIMIT 1`, params);
      const existing = ex.rows[0] as Row | undefined;
      if (existing) {
        const finalId = String(existing["id"] ?? deterministic);
        mapping.set(oldId, finalId);
        const updates: Row = {};
        const existingRole = String(existing["role"] ?? "").toLowerCase();
        const keepRole = existingRole === "admin" || existingRole === "owner";
        for (const c of common) {
          if (c === "id") continue;
          const nv = payload[c];
          const ev = existing[c];
          if (c === "role") { if (!keepRole && nv != null) updates[c] = nv; continue; }
          if (PROTECTIVE.has(c)) { if ((ev == null || ev === "") && nv != null && nv !== "") updates[c] = nv; continue; }
          if (nv !== undefined && nv !== null) updates[c] = nv;
        }
        if (Object.keys(updates).length === 0) { skipped++; continue; }
        const setCols = Object.keys(updates);
        const setVals = setCols.map((c) => updates[c]);
        const params2 = [...setVals, finalId];
        await supa.query(
          `UPDATE users SET ${setCols.map((c, i) => `${quote(c)}=$${i + 1}`).join(", ")} WHERE ${quote("id")}=$${params2.length}`,
          params2
        );
        updated++;
      } else {
        const cols = Object.keys(payload).filter((c) => supaSet.has(c));
        const values = cols.map((c) => payload[c]);
        await supa.query(
          `INSERT INTO users (${cols.map(quote).join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")})`,
          values
        );
        mapping.set(oldId, deterministic);
        inserted++;
      }
    } catch (e) {
      failed++;
      console.log("USER_ROW_FAILED old=" + maskId(oldId) + " err=" + String((e as Error).message).replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2").slice(0, 140));
    }
  }
  if (!apply) {
    console.log("PLANNED_INSERT=" + plannedInsert + " PLANNED_UPDATE=" + plannedUpdate);
    let pv = 0; for (const [o, n] of mapping) { if (pv++ >= 20) break; console.log("MAP " + maskId(o) + " -> " + maskId(n)); }
    console.log("DRY_RUN_COMPLETE");
  } else {
    console.log("USERS_INSERTED=" + inserted + " USERS_UPDATED=" + updated + " SKIPPED=" + skipped + " FAILED=" + failed);
  }
  // Провайдер-идентичности без токенов.
  if (mapping.size > 0 && (await tableExists(neon, "accounts")) && (await tableExists(supa, "accounts"))) {
    const nA = await columnsOf(neon, "accounts");
    const sA = await columnsOf(supa, "accounts");
    const naUid = pick(nA, ["user_id", "userId"]);
    const naProv = pick(nA, ["provider"]);
    const naPaId = pick(nA, ["provider_account_id", "providerAccountId", "account_id", "accountId"]);
    const naType = pick(nA, ["type"]);
    const saUid = pick(sA, ["user_id", "userId"]);
    const saProv = pick(sA, ["provider"]);
    const saPaId = pick(sA, ["provider_account_id", "providerAccountId", "account_id", "accountId"]);
    const saType = pick(sA, ["type"]);
    const saId = pick(sA, ["id"]);
    if (naUid && naProv && naPaId && saUid && saProv && saPaId) {
      const sel = [naUid, naProv, naPaId]; if (naType) sel.push(naType);
      const accRes = await neon.query(`SELECT ${Array.from(new Set(sel)).map(quote).join(", ")} FROM accounts LIMIT 200000`, []);
      let ai = 0, as_ = 0, af = 0;
      for (const acc of accRes.rows as Row[]) {
        const newU = mapping.get(String(acc[naUid] ?? ""));
        if (!newU) { as_++; continue; }
        const provider = cleanText(acc[naProv], 80).toLowerCase();
        const paId = cleanText(acc[naPaId], 160);
        const type = naType ? (cleanText(acc[naType], 40) || "oauth") : "oauth";
        if (!provider || !paId) { as_++; continue; }
        if (!apply) { ai++; continue; }
        try {
          const dup = await supa.query(`SELECT 1 FROM accounts WHERE ${quote(saProv)}=$1 AND ${quote(saPaId)}=$2 LIMIT 1`, [provider, paId]);
          if (dup.rowCount && dup.rowCount > 0) { as_++; continue; }
          const p: Row = {};
          if (saId) p[saId] = crypto.randomUUID();
          p[saUid] = newU; p[saProv] = provider; p[saPaId] = paId; if (saType) p[saType] = type;
          const cols = Object.keys(p).filter((c) => sA.has(c));
          await supa.query(`INSERT INTO accounts (${cols.map(quote).join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")})`, cols.map((c) => p[c]));
          ai++;
        } catch (e) { af++; console.log("ACCOUNT_ROW_FAILED err=" + String((e as Error).message).slice(0, 120)); }
      }
      console.log("ACCOUNTS_" + (apply ? "INSERTED=" + ai : "PLANNED=" + ai) + " SKIPPED=" + as_ + " FAILED=" + af);
    } else { console.log("ACCOUNTS_SCHEMA_UNSUPPORTED"); }
  }
  // Опционально: user-scoped данные (история/заказы/голоса/проекты), без секретов.
  if (migrateUserTables && mapping.size > 0) {
    for (const t of RELATED_TABLES) {
      if (!(await tableExists(neon, t)) || !(await tableExists(supa, t))) continue;
      const nC = await columnsOf(neon, t);
      const sC = await columnsOf(supa, t);
      const nUid = pick(nC, ["user_id", "userId"]);
      const sUid = pick(sC, ["user_id", "userId"]);
      if (!nUid || !sUid) { console.log(t + "_SKIP no_user_id"); continue; }
      const commonT = Array.from(nC).filter((c) => sC.has(c));
      if (commonT.length === 0) { console.log(t + "_SKIP no_common_cols"); continue; }
      const res = await neon.query(`SELECT ${commonT.map(quote).join(", ")} FROM ${quote(t)} LIMIT 200000`, []);
      let ri = 0, rs = 0, rf = 0;
      for (const r of res.rows as Row[]) {
        const newU = mapping.get(String(r[nUid] ?? ""));
        if (!newU) { rs++; continue; }
        const p: Row = {};
        for (const c of commonT) p[c] = r[c];
        p[sUid] = newU;
        if (!apply) { ri++; continue; }
        try {
          const cols = Object.keys(p).filter((c) => sC.has(c));
          await supa.query(`INSERT INTO ${quote(t)} (${cols.map(quote).join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")})`, cols.map((c) => p[c]));
          ri++;
        } catch (e) { rf++; }
      }
      console.log(t + "_" + (apply ? "INSERTED=" + ri : "PLANNED=" + ri) + " SKIPPED=" + rs + " FAILED=" + rf);
    }
  }
  const finalCount = await supa.query("SELECT COUNT(*)::int AS n FROM users");
  console.log("SUPABASE_USERS_AFTER=" + String(finalCount.rows[0]?.n ?? 0));
  await neon.end(); await supa.end();
}
main().catch((e: unknown) => {
  console.error("NEON_ACCOUNT_MIGRATION_FAIL=" + String((e as Error).message).replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2").slice(0, 220));
  process.exitCode = 1;
});