import fs from "node:fs";
import path from "node:path";
import { randomBytes, scryptSync } from "node:crypto";
function loadEnv() {
  const roots = [process.cwd(), path.resolve(process.cwd(), "..")];
  for (const root of roots) for (const file of [".env.local", ".env"]) {
    const p = path.join(root, file);
    if (!fs.existsSync(p)) continue;
    for (const raw of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
      if (!(key in process.env)) process.env[key] = val;
    }
  }
}
loadEnv();
const email = String(process.env.GP_ADMIN_EMAIL || "").toLowerCase().trim();
const password = String(process.env.GP_ADMIN_PASSWORD || "");
const explicit = String(process.env.GP_ADMIN_STEAM_ID || "").trim();
const listEnv = String(process.env.GP_ADMIN_STEAM_IDS || "").split(",").map(x => x.trim()).filter(Boolean);
const candidateIds = explicit ? [explicit] : listEnv;
let desiredUsername = String(process.env.GP_ADMIN_USERNAME || email.split("@")[0] || "admin").toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 24) || "admin";
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("GP_ADMIN_EMAIL invalid");
if (password.length < 8) throw new Error("GP_ADMIN_PASSWORD too short");
function hashPassword(pw) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(pw, salt, 64).toString("hex");
}
const { eq, inArray } = await import("drizzle-orm");
const { db } = await import("../packages/db/src/client.ts");
const schema = await import("../packages/db/src/schema/index.ts");
const users = schema.users;
const localAccounts = schema.localAccounts;
if (!localAccounts) throw new Error("localAccounts schema missing");
let target = null, source = "";
if (candidateIds.length > 0) {
  const rows = await db.select().from(users).where(inArray(users.steamId, candidateIds));
  target = rows.find(r => r.role === "admin" || r.role === "owner") || rows[0] || null;
  if (target) source = "bootstrap-existing";
  else {
    const [created] = await db.insert(users).values({
      id: "steam:" + candidateIds[0], steamId: candidateIds[0], name: "GAMEPORT Admin",
      email, image: null, role: "admin", premiumTier: "free", isPro: false, bonusVotes: 0, boosters: 0, autoVote: false,
    }).returning();
    if (!created) throw new Error("create admin failed");
    target = created; source = "bootstrap-created";
  }
} else {
  const admins = await db.select().from(users).where(inArray(users.role, ["admin", "owner"])).limit(20);
  if (admins.length === 0) throw new Error("no admin/owner and no bootstrap SteamIDs");
  target = admins.find(a => String(a.email || "").toLowerCase() === email) || (admins.length === 1 ? admins[0] : null);
  if (!target) { console.error("ambiguous admins:", admins.map(a => ({ id: a.id, steamId: a.steamId, email: a.email }))); throw new Error("ambiguous admin target"); }
  source = "db-role";
}
if (!target.steamId && candidateIds.length > 0) {
  await db.update(users).set({ steamId: candidateIds[0] }).where(eq(users.id, target.id));
  target.steamId = candidateIds[0];
}
if (target.role !== "admin" && target.role !== "owner") {
  await db.update(users).set({ role: "admin" }).where(eq(users.id, target.id));
  target.role = "admin";
}
const [emailOwner] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
if (emailOwner && emailOwner.id !== target.id) throw new Error("users.email occupied by " + emailOwner.id);
await db.update(users).set({ email, name: target.name || "GAMEPORT Admin" }).where(eq(users.id, target.id));
const [localByEmail] = await db.select({ userId: localAccounts.userId }).from(localAccounts).where(eq(localAccounts.email, email)).limit(1);
if (localByEmail && localByEmail.userId !== target.id) throw new Error("local email bound to " + localByEmail.userId);
const passwordHash = hashPassword(password);
let username = desiredUsername;
for (let i = 0; i < 12; i++) {
  const [byU] = await db.select({ userId: localAccounts.userId }).from(localAccounts).where(eq(localAccounts.username, username)).limit(1);
  if (!byU || byU.userId === target.id) break;
  username = desiredUsername + (i === 0 ? "_admin" : "_admin_" + i);
}
const [localByUser] = await db.select().from(localAccounts).where(eq(localAccounts.userId, target.id)).limit(1);
if (localByUser) await db.update(localAccounts).set({ email, username, passwordHash }).where(eq(localAccounts.userId, target.id));
else await db.insert(localAccounts).values({ userId: target.id, email, username, passwordHash });
console.log(JSON.stringify({ ok: true, source, userId: target.id, steamId: target.steamId || null, email, username, role: target.role }, null, 2));