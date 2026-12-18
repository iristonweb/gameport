import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import { Client } from "pg";
import crypto from "node:crypto";
function normalizeUrl(value: string): string {
  const qIndex = value.indexOf("?");
  if (qIndex < 0) return value;
  const base = value.slice(0, qIndex);
  const query = value.slice(qIndex + 1);
  const parts = query
    .split("&")
    .filter((part) => part.length > 0 && !/^sslmode=/i.test(part));
  return parts.length > 0 ? base + "?" + parts.join("&") : base;
}
function maskId(value: unknown): string {
  if (value == null) return "null";
  const s = String(value);
  if (s.length <= 8) return s[0] + "**";
  return s.slice(0, 4) + "**" + s.slice(-2);
}
function maskSteam(value: unknown): string {
  if (value == null) return "null";
  const s = String(value);
  if (s.length <= 8) return "***";
  return s.slice(0, 7) + "..." + s.slice(-4);
}
async function getColumns(client: Client, table: string): Promise<Map<string, { nullable: boolean; hasDefault: boolean }>> {
  const res = await client.query(
    `
      SELECT column_name, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = $1
    `,
    [table]
  );
  const map = new Map<string, { nullable: boolean; hasDefault: boolean }>();
  for (const row of res.rows as Array<{ column_name: string; is_nullable: string; column_default: string | null }>) {
    map.set(String(row.column_name), {
      nullable: String(row.is_nullable).toLowerCase() === "yes",
      hasDefault: row.column_default != null,
    });
  }
  return map;
}
async function main(): Promise<void> {
  const rawUrl = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "").trim();
  const adminSteam = (process.env.ADMIN_STEAM_ID ?? "").trim();
  if (!rawUrl) {
    console.log("NO_DB_URL");
    process.exit(1);
  }
  const client = new Client({
    connectionString: normalizeUrl(rawUrl),
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });
  await client.connect();
  const usersCols = await getColumns(client, "users");
  const colNames = new Set(usersCols.keys());
  const steamCol = ["steam_id", "steamid", "steam_identifier"].find((c) => colNames.has(c));
  const roleCol = colNames.has("role") ? "role" : null;
  const isProCol = ["is_pro", "ispro", "premium"].find((c) => colNames.has(c));
  const idCol = colNames.has("id") ? "id" : null;
  const createdAtCol = colNames.has("created_at") ? "created_at" : null;
  const updatedAtCol = colNames.has("updated_at") ? "updated_at" : null;
  const nameCol = colNames.has("name") ? "name" : null;
  if (!steamCol || !idCol) {
    console.log("USERS_SCHEMA_UNEXPECTED steamCol=" + String(steamCol) + " idCol=" + String(idCol));
    await client.end();
    process.exit(2);
  }
  const variants: string[] = [];
  if (adminSteam) {
    variants.push(adminSteam);
    variants.push("steam:" + adminSteam);
    variants.push("steamid:" + adminSteam);
    variants.push("steam_" + adminSteam);
  }
  console.log("ADMIN_STEAM_ID_PRESENT=" + String(Boolean(adminSteam)));
  console.log("ADMIN_STEAM_ID_LENGTH=" + String(adminSteam.length));
  const selectSql = `
    SELECT ${idCol} AS id, ${steamCol} AS steam_id${roleCol ? ", " + roleCol + " AS role" : ""}${isProCol ? ", " + isProCol + " AS is_pro" : ""}${createdAtCol ? ", " + createdAtCol + " AS created_at" : ""}
    FROM users
    WHERE ${steamCol} = ANY($1::text[])
    LIMIT 1
  `;
  let found: any = null;
  if (variants.length > 0) {
    const res = await client.query(selectSql, [variants]);
    found = res.rows[0] ?? null;
  } else {
    const res = await client.query(`SELECT * FROM users LIMIT 1`);
    found = res.rows[0] ?? null;
  }
  if (found) {
    console.log(
      "USER_FOUND id=" + maskId(found.id) +
      " steam=" + maskSteam(found.steam_id) +
      " role=" + String(found.role ?? "null") +
      " isPro=" + String(found.is_pro ?? "null")
    );
    if (roleCol && found.role !== "admin" && found.role !== "owner") {
      try {
        await client.query(`UPDATE users SET ${roleCol} = 'admin' WHERE ${idCol} = $1`, [found.id]);
        console.log("ROLE_UPDATED_TO_ADMIN id=" + maskId(found.id));
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.log("ROLE_UPDATE_FAILED=" + msg.replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2"));
      }
    }
    if (isProCol && !found.is_pro) {
      try {
        await client.query(`UPDATE users SET ${isProCol} = true WHERE ${idCol} = $1`, [found.id]);
        console.log("IS_PRO_UPDATED id=" + maskId(found.id));
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.log("IS_PRO_UPDATE_FAILED=" + msg.replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2"));
      }
    }
  } else if (adminSteam) {
    console.log("USER_NOT_FOUND_FOR_ADMIN_STEAM_ID");
    const wanted: Record<string, unknown> = {
      id: crypto.randomUUID(),
      [steamCol]: "steam:" + adminSteam,
      role: "admin",
      is_pro: true,
      name: "GAMEPORT Admin",
      created_at: new Date(),
      updated_at: new Date(),
    };
    const insertCols = Object.keys(wanted).filter((c) => colNames.has(c));
    const requiredNoDefault = [...usersCols.entries()]
      .filter(([, meta]) => !meta.nullable && !meta.hasDefault)
      .map(([c]) => c);
    const missingRequired = requiredNoDefault.filter((c) => !insertCols.includes(c));
    if (missingRequired.length > 0) {
      console.log("USER_CREATE_SKIPPED missingRequired=" + missingRequired.join(","));
    } else {
      const placeholders = insertCols.map((_, i) => "$" + String(i + 1));
      const values = insertCols.map((c) => wanted[c]);
      try {
        await client.query(
          `INSERT INTO users (${insertCols.join(", ")}) VALUES (${placeholders.join(", ")})`,
          values
        );
        console.log("USER_CREATED id=" + maskId(wanted.id) + " steam=" + maskSteam(wanted[steamCol]));
      } catch (e) {
        const err = e as { code?: string; message?: string };
        const msg = String(err.message ?? e).replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2");
        if (err.code === "23505") {
          console.log("USER_CREATE_CONFLICT_TRYING_UPDATE");
          try {
            await client.query(
              `UPDATE users SET ${roleCol ?? "role"} = 'admin' WHERE ${steamCol} = ANY($1::text[])`,
              [["steam:" + adminSteam, adminSteam]]
            );
            console.log("USER_UPDATED_AFTER_CONFLICT");
          } catch (e2) {
            const msg2 = e2 instanceof Error ? e2.message : String(e2);
            console.log("USER_UPDATE_AFTER_CONFLICT_FAILED=" + msg2.replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2"));
          }
        } else {
          console.log("USER_CREATE_FAILED=" + msg);
        }
      }
    }
  } else {
    console.log("NO_ADMIN_STEAM_ID_AND_NO_USER_FOUND");
  }
  const counts = [
    "games",
    "servers",
    "users",
    "projects",
    "server_status_snapshots",
    "shop_products",
    "shop_orders",
    "transactions",
    "tickets",
    "promo_codes",
    "giveaways",
    "blog_posts",
  ];
  console.log("");
  console.log("--- Supabase counts ---");
  for (const t of counts) {
    try {
      const reg = await client.query(`SELECT to_regclass('public.${t}') AS reg`);
      if (!reg.rows[0]?.reg) {
        console.log(t + "=missing");
        continue;
      }
      const c = await client.query(`SELECT COUNT(*)::int AS c FROM "${t}"`);
      console.log(t + "=" + String(c.rows[0]?.c ?? 0));
    } catch {
      console.log(t + "=error");
    }
  }
  await client.end();
}
main().catch((e: unknown) => {
  const msg = e instanceof Error ? e.message : String(e);
  console.error("SUPABASE_USER_AUDIT_FATAL=" + msg.replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2"));
  process.exitCode = 1;
});