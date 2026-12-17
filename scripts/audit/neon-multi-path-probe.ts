import { Client } from "pg";
const raw = process.env.__NEON_PROBE_URL__ ?? "";
if (!raw) { console.log("NEON_PROBE_NO_URL"); process.exit(0); }
function stripSsl(v: string): string {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const q = v.slice(i + 1);
  const parts = q.split("&").filter(p => p && !/^sslmode=/i.test(p));
  return parts.length ? b + "?" + parts.join("&") : b;
}
function variants(u: string): { label: string; url: string }[] {
  const out: { label: string; url: string }[] = [];
  // A: как есть (обычно pooler session :5432)
  out.push({ label: "A_pooler_session", url: stripSsl(u) });
  // B: transaction pooler :6543
  out.push({ label: "B_pooler_transaction", url: stripSsl(u).replace(":5432/", ":6543/") });
  // C: прямой endpoint (-pooler. -> .)
  const direct = u.replace("-pooler.", ".");
  out.push({ label: "C_direct_endpoint", url: stripSsl(direct) });
  return out;
}
function maskErr(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  return m.replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2").slice(0, 140);
}
async function tryOne(label: string, url: string): Promise<boolean> {
  const c = new Client({ connectionString: url, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 12000 });
  try {
    await c.connect();
    await c.query("SELECT 1");
    // read-only counts, если коннект жив
    let servers = "n/a", users = "n/a";
    try { const r = await c.query(`SELECT to_regclass('public.servers') AS r`); if (r.rows[0]?.r) { const n = await c.query(`SELECT COUNT(*)::int AS n FROM servers`); servers = String(n.rows[0]?.n ?? 0); } } catch {}
    try { const r = await c.query(`SELECT to_regclass('public.users') AS r`); if (r.rows[0]?.r) { const n = await c.query(`SELECT COUNT(*)::int AS n FROM users`); users = String(n.rows[0]?.n ?? 0); } } catch {}
    console.log(label + " OK servers=" + servers + " users=" + users);
    await c.end();
    return true;
  } catch (e) {
    console.log(label + " FAIL " + maskErr(e));
    try { await c.end(); } catch {}
    return false;
  }
}
async function main() {
  let any = false;
  for (const v of variants(raw)) {
    const ok = await tryOne(v.label, v.url);
    if (ok) any = true;
  }
  console.log("NEON_ANY_PATH_OK=" + String(any));
}
main();