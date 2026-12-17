import tls from "node:tls";
import fs from "node:fs";
import path from "node:path";
const HOST = "aws-0-eu-west-1.pooler.supabase.com";
const PORT = 5432;
type Cert = tls.DetailedPeerCertificate;
function cnToString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value.join(",");
  return value ?? "";
}
function line(cert: Cert, depth: number): string {
  const subj = cnToString(cert.subject?.CN) || JSON.stringify(cert.subject ?? {});
  const iss = cnToString(cert.issuer?.CN) || JSON.stringify(cert.issuer ?? {});
  const org = cnToString((cert.issuer as { O?: string | string[] } | undefined)?.O);
  return "  ".repeat(depth) + "subject=" + subj + " | issuer=" + iss + (org ? " (org=" + org + ")" : "") + " | " + String(cert.valid_from) + " .. " + String(cert.valid_to);
}
const SUSPICIOUS_ROOTS = /kaspersky|eset|avast|avg|bitdefender|sophos|zscaler|cisco|fortinet|paloalto|checkpoint|netskope|symantec|mcafee|trend micro|drweb|360|qihoo|f-secure|g data/i;
async function inspect(rejectUnauthorized: boolean): Promise<{ ok: boolean; authError: string; chain: string[]; suspicious: string | null; issuerOrg: string | null }> {
  return new Promise((resolve) => {
    const chain: string[] = [];
    let suspicious: string | null = null;
    let issuerOrg: string | null = null;
    const socket = tls.connect(
      { host: HOST, port: PORT, rejectUnauthorized, servername: HOST },
      () => {
        const cert = socket.getPeerCertificate(true) as Cert;
        const authError = String(socket.authorizationError ?? "");
        let cur: Cert | undefined = cert;
        let depth = 0;
        const seen = new Set<string>();
        while (cur && depth < 8) {
          const key = cnToString(cur.subject?.CN) + "|" + cnToString(cur.issuer?.CN);
          if (seen.has(key)) break;
          seen.add(key);
          const text = line(cur, depth);
          chain.push(text);
          const issCN = cnToString(cur.issuer?.CN);
          const subjCN = cnToString(cur.subject?.CN);
          const issO = cnToString((cur.issuer as { O?: string | string[] } | undefined)?.O);
          if (SUSPICIOUS_ROOTS.test(issCN) || SUSPICIOUS_ROOTS.test(subjCN) || SUSPICIOUS_ROOTS.test(issO)) {
            suspicious = issCN || subjCN || issO || "unknown";
          }
          if (depth === 0) issuerOrg = issO || null;
          cur = cur.issuerCertificate;
          depth += 1;
        }
        socket.end();
        resolve({ ok: true, authError, chain, suspicious, issuerOrg });
      }
    );
    socket.setTimeout(12000);
    socket.on("timeout", () => { socket.destroy(); resolve({ ok: false, authError: "TIMEOUT", chain, suspicious, issuerOrg }); });
    socket.on("error", (e: NodeJS.ErrnoException) => {
      resolve({ ok: false, authError: (e.code ?? "") + " " + e.message, chain, suspicious, issuerOrg });
    });
  });
}
async function main(): Promise<void> {
  const L: string[] = [];
  L.push("# TLS chain inspection: " + HOST + ":" + String(PORT));
  L.push("");
  L.push("Generated: " + new Date().toISOString());
  L.push("");
  const strict = await inspect(true);
  L.push("## rejectUnauthorized=true");
  L.push("");
  L.push("- handshake: " + String(strict.ok));
  L.push("- authorizationError: " + (strict.authError || "none"));
  L.push("");
  const loose = await inspect(false);
  L.push("## rejectUnauthorized=false (read chain only)");
  L.push("");
  L.push("- handshake: " + String(loose.ok));
  L.push("- authorizationError: " + (loose.authError || "none"));
  L.push("- leaf issuer org: " + (loose.issuerOrg || "unknown"));
  L.push("");
  L.push("```text");
  for (const c of loose.chain) L.push(c);
  L.push("```");
  L.push("");
  L.push("## Verdict");
  L.push("");
  if (loose.suspicious) {
    L.push("- LOCAL TLS INTERCEPTION: chain contains issuer/subject matching a security product: " + loose.suspicious);
    L.push("- Fix: export that root CA and set NODE_EXTRA_CA_CERTS, or add host exclusion in the product.");
  } else if (!loose.ok) {
    L.push("- Handshake failed even without verification: network-level block, not a cert trust issue.");
  } else if (strict.ok) {
    L.push("- TLS verification passes. Earlier SELF_SIGNED_CERT_IN_CHAIN was either transient or env-specific.");
  } else {
    L.push("- Chain is private/self-signed, no known security-product issuer. Likely Supabase placeholder cert while project provisions.");
    L.push("- Check project status in Supabase dashboard; retry once Active.");
  }
  fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), "docs", "TLS-INSPECT.md"), L.join("\n") + "\n", "utf8");
  console.log(L.join("\n"));
}
main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : String(e)); process.exitCode = 1; });