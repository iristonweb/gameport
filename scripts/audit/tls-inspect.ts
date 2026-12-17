import { Client } from "pg";
import type { ClientConfig } from "pg";
import fs from "node:fs";
import path from "node:path";
import { describeError } from "../../src/lib/diag/report";
const HOST = "aws-0-eu-west-1.pooler.supabase.com";
const PORT = 5432;
const USER = "postgres.urzzskiitinpeshnhydf";
const DB = "postgres";
const watchdog = setTimeout(() => { console.error("watchdog"); process.exit(3); }, 60_000);
async function tryConnect(ssl: ClientConfig["ssl"], label: string): Promise<{ ok: boolean; error: string | null; serverVersion: string | null }> {
  const cfg: ClientConfig = {
    host: HOST,
    port: PORT,
    user: USER,
    password: "dummy-not-used",
    database: DB,
    ssl,
    connectionTimeoutMillis: 10000,
  };
  const client = new Client(cfg);
  try {
    await client.connect();
    const res = await client.query("SHOW server_version");
    const version = res.rows[0]?.server_version ?? null;
    await client.end();
    return { ok: true, error: null, serverVersion: version };
  } catch (e) {
    const err = describeError(e);
    try { await client.end(); } catch {}
    return { ok: false, error: err, serverVersion: null };
  }
}
async function main(): Promise<void> {
  const L: string[] = [];
  L.push("# TLS inspect via pg SSLRequest: " + HOST + ":" + String(PORT));
  L.push("");
  L.push("Generated: " + new Date().toISOString());
  L.push("");
  L.push("## mode: ssl=false (no TLS)");
  const noSsl = await tryConnect(false, "no-ssl");
  L.push("- ok: " + String(noSsl.ok));
  if (noSsl.error) { L.push("- error:"); L.push("```text"); L.push(noSsl.error); L.push("```"); }
  L.push("");
  L.push("## mode: ssl={rejectUnauthorized:false}");
  const loose = await tryConnect({ rejectUnauthorized: false }, "loose");
  L.push("- ok: " + String(loose.ok));
  L.push("- server_version: " + (loose.serverVersion ?? "n/a"));
  if (loose.error) { L.push("- error:"); L.push("```text"); L.push(loose.error); L.push("```"); }
  L.push("");
  L.push("## mode: ssl={rejectUnauthorized:true}");
  const strict = await tryConnect({ rejectUnauthorized: true }, "strict");
  L.push("- ok: " + String(strict.ok));
  if (strict.error) { L.push("- error:"); L.push("```text"); L.push(strict.error); L.push("```"); }
  L.push("");
  L.push("## Verdict");
  L.push("");
  if (loose.ok) {
    L.push("- Connection with sslmode=no-verify works. Server version: " + (loose.serverVersion ?? "unknown"));
    L.push("- If strict fails with SELF_SIGNED or UNABLE_TO_VERIFY, the server uses a placeholder cert (project still provisioning) or a local TLS interceptor.");
    if (!strict.ok && strict.error?.includes("SELF_SIGNED")) {
      L.push("- SELF_SIGNED_CERT_IN_CHAIN detected: project likely in 'Coming up' status. Wait for Active in Supabase dashboard, then switch to sslmode=require.");
    }
  } else if (noSsl.ok) {
    L.push("- Server accepts plain connection (no TLS). Use sslmode=disable.");
  } else {
    L.push("- Neither TLS nor plain connection works. Check network/firewall.");
  }
  fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), "docs", "TLS-INSPECT.md"), L.join("\n") + "\n", "utf8");
  console.log(L.join("\n"));
}
main()
  .catch((e: unknown) => { console.error(describeError(e)); process.exitCode = 1; })
  .finally(() => { clearTimeout(watchdog); });