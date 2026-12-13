import fs from "node:fs";
import path from "node:path";
import { randomBytes, scryptSync } from "node:crypto";
function loadEnvFiles() {
  const roots = [process.cwd(), path.resolve(process.cwd(), "..")];
  const files = [".env.local", ".env"];
  for (const root of roots) {
    for (const file of files) {
      const p = path.join(root, file);
      if (!fs.existsSync(p)) continue;
      const text = fs.readFileSync(p, "utf8");
      for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eq = line.indexOf("=");
        if (eq <= 0) continue;
        const key = line.slice(0, eq).trim();
        let value = line.slice(eq + 1).trim();
        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1);
        }
        if (!(key in process.env)) {
          process.env[key] = value;
        }
      }
    }
  }
}
loadEnvFiles();
const email = String(process.env.GP_ADMIN_EMAIL || "").toLowerCase().trim();
const password = String(process.env.GP_ADMIN_PASSWORD || "");
const explicitSteamId = String(process.env.GP_ADMIN_STEAM_ID || "").trim();
const steamIdsEnv = String(process.env.GP_ADMIN_STEAM_IDS || "")
  .split(",")
  .map((x) => x.trim())
  .filter(Boolean);
const candidateIds = explicitSteamId ? [explicitSteamId] : steamIdsEnv;
const rawUsername = String(process.env.GP_ADMIN_USERNAME || email.split("@")[0] || "admin").toLowerCase();
let desiredUsername = rawUsername.replace(/[^a-z0-9_]/g, "_").slice(0, 24);
if (!desiredUsername) desiredUsername = "admin";
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  throw new Error("GP_ADMIN_EMAIL is missing or invalid");
}
if (password.length < 8) {
  throw new Error("GP_ADMIN_PASSWORD is too short");
}
function hashPassword(pw) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(pw, salt, 64).toString("hex");
  return salt + ":" + hash;
}
const { eq, inArray } = await import("drizzle-orm");
const { db } = await import("../packages/db/src/client.ts");
const schema = await import("../packages/db/src/schema/index.ts");
const users = schema.users;
const localAccounts = schema.localAccounts;
if (!localAccounts) {
  throw new Error("localAccounts schema is missing");
}
let target = null;
let source = "";
if (candidateIds.length > 0) {
  const rows = await db
    .select()
    .from(users)
    .where(inArray(users.steamId, candidateIds));
  target =
    rows.find((r) => r.role === "admin" || r.role === "owner") ||
    rows[0] ||
    null;
  if (target) {
    source = "bootstrap-existing-user";
  } else {
    const steamId = candidateIds[0];
    const [created] = await db
      .insert(users)
      .values({
        id: "steam:" + steamId,
        steamId,
        name: "GAMEPORT Admin",
        email,
        image: null,
        role: "admin",
        premiumTier: "free",
        isPro: false,
        bonusVotes: 0,
        boosters: 0,
        autoVote: false,
      })
      .returning();
    if (!created) throw new Error("Failed to create admin user");
    target = created;
    source = "bootstrap-created-user";
  }
} else {
  const admins = await db
    .select()
    .from(users)
    .where(inArray(users.role, ["admin", "owner"]))
    .limit(20);
  if (admins.length === 0) {
    throw new Error("No admin/owner users found and no bootstrap SteamIDs were detected");
  }
  target = admins.find((a) => String(a.email || "").toLowerCase() === email) || null;
  if (!target && admins.length === 1) {
    target = admins[0];
  }
  if (!target && admins.length > 1) {
    console.error("Multiple admin/owner users found. Set GP_ADMIN_STEAM_ID and rerun.");
    for (const a of admins) {
      console.error({
        id: a.id,
        steamId: a.steamId,
        name: a.name,
        email: a.email,
        role: a.role,
      });
    }
    throw new Error("Ambiguous admin target");
  }
  source = "db-role-admin";
}
if (!target) throw new Error("Target admin user was not resolved");
// Ensure SteamID is present if we know candidate IDs.
if (!target.steamId && candidateIds.length > 0) {
  await db
    .update(users)
    .set({ steamId: candidateIds[0] })
    .where(eq(users.id, target.id));
  target.steamId = candidateIds[0];
}
// Ensure admin role, but preserve owner if already owner.
if (target.role !== "admin" && target.role !== "owner") {
  await db
    .update(users)
    .set({ role: "admin" })
    .where(eq(users.id, target.id));
  target.role = "admin";
}
// Check users.email conflict.
const [emailOwner] = await db
  .select({ id: users.id })
  .from(users)
  .where(eq(users.email, email))
  .limit(1);
if (emailOwner && emailOwner.id !== target.id) {
  throw new Error("users.email is already occupied by another account: " + emailOwner.id);
}
await db
  .update(users)
  .set({
    email,
    name: target.name || "GAMEPORT Admin",
  })
  .where(eq(users.id, target.id));
// Check localAccounts.email conflict.
const [localByEmail] = await db
  .select({ userId: localAccounts.userId })
  .from(localAccounts)
  .where(eq(localAccounts.email, email))
  .limit(1);
if (localByEmail && localByEmail.userId !== target.id) {
  throw new Error("local_accounts.email is already bound to another user: " + localByEmail.userId);
}
const passwordHash = hashPassword(password);
let username = desiredUsername;
for (let i = 0; i < 12; i++) {
  const [byUsername] = await db
    .select({ userId: localAccounts.userId })
    .from(localAccounts)
    .where(eq(localAccounts.username, username))
    .limit(1);
  if (!byUsername || byUsername.userId === target.id) break;
  if (i === 0) {
    username = desiredUsername + "_admin";
  } else {
    username = desiredUsername + "_admin_" + i;
  }
}
const [localByUser] = await db
  .select()
  .from(localAccounts)
  .where(eq(localAccounts.userId, target.id))
  .limit(1);
if (localByUser) {
  await db
    .update(localAccounts)
    .set({
      email,
      username,
      passwordHash,
    })
    .where(eq(localAccounts.userId, target.id));
} else {
  await db
    .insert(localAccounts)
    .values({
      userId: target.id,
      email,
      username,
      passwordHash,
    });
}
console.log(
  JSON.stringify(
    {
      ok: true,
      source,
      userId: target.id,
      steamId: target.steamId || null,
      email,
      username,
      role: target.role,
      passwordStoredAs: "scrypt salt:hash",
    },
    null,
    2
  )
);