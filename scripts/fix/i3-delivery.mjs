import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i3-delivery");
fs.mkdirSync(BK, { recursive: true });
const nobom = s => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
const P = p => path.join(R, p);
const rd = p => fs.readFileSync(P(p), "utf8");
const wr = (p, s) => { fs.mkdirSync(path.dirname(P(p)), { recursive: true }); fs.writeFileSync(P(p), s, "utf8"); };
function bk(p){ if(!fs.existsSync(P(p)))return; const d=path.join(BK,p.replace(/[\\/:*?"<>|[\]]/g,"_")); fs.mkdirSync(path.dirname(d),{recursive:true}); fs.copyFileSync(P(p),d); }
const out=[], warn=[];
function patch(file, pairs, regexes){
  if(!fs.existsSync(P(file))){ warn.push("missing "+file); return; }
  bk(file);
  let s = nobom(rd(file)), n = 0;
  for (const [a,b] of (pairs||[])){
    if(!s.includes(a)){ warn.push(file+" :: not found :: "+String(a).slice(0,70)); continue; }
    n += s.split(a).length - 1; s = s.split(a).join(b);
  }
  for (const [re,b] of (regexes||[])){
    const hits = (s.match(re)||[]).length;
    if(!hits){ warn.push(file+" :: regex miss :: "+String(re).slice(0,60)); continue; }
    s = s.replace(re,b); n += hits;
  }
  wr(file,s); out.push(file+"  ("+n+")");
}
const RCON = `import net from "node:net";
import { eq } from "drizzle-orm";
import { createDecipheriv } from "node:crypto";
import { db } from "../../packages/db/src/client";
import { servers } from "../../packages/db/src/schema";
import { isRconTemplateSafe } from "./shop";
export type RconResult = { success: boolean; output?: string; error?: string };
const ENC_KEY = process.env.RCON_ENCRYPTION_KEY ?? "";
/** Accepts AES-256-GCM envelope (iv16+tag16+ct) or legacy plaintext. */
export function resolveRconPassword(stored: string | null | undefined): string | null {
  const raw = String(stored ?? "").trim();
  if (!raw) return null;
  if (ENC_KEY && /^[A-Za-z0-9+/=]+$/.test(raw)) {
    try {
      const buf = Buffer.from(raw, "base64");
      if (buf.length >= 33) {
        const d = createDecipheriv("aes-256-gcm", Buffer.from(ENC_KEY, "hex"), buf.subarray(0, 16));
        d.setAuthTag(buf.subarray(16, 32));
        return Buffer.concat([d.update(buf.subarray(32)), d.final()]).toString("utf8");
      }
    } catch {
      // not an envelope: fall through to legacy plaintext
    }
  }
  return raw;
}
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function buildPacket(id: number, type: number, body: string): Buffer {
  const bodyBuf = Buffer.from(body, "utf8");
  const size = 4 + 4 + bodyBuf.length + 2;
  const buf = Buffer.alloc(size + 4);
  buf.writeInt32LE(size, 0);
  buf.writeInt32LE(id, 4);
  buf.writeInt32LE(type, 8);
  bodyBuf.copy(buf, 12);
  buf.writeUInt8(0, 12 + bodyBuf.length);
  buf.writeUInt8(0, 13 + bodyBuf.length);
  return buf;
}
function exec(host: string, port: number, password: string, command: string): Promise<RconResult> {
  return new Promise<RconResult>((resolve) => {
    let settled = false;
    let buffer = Buffer.alloc(0);
    let authed = false;
    let response = "";
    const AUTH_ID = 1;
    const CMD_ID = 2;
    const socket = net.createConnection({ host, port });
    const timer = setTimeout(() => finish({ success: false, error: "RCON_TIMEOUT" }), 9000);
    function finish(result: RconResult) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { socket.destroy(); } catch {}
      resolve(result);
    }
    function process() {
      while (buffer.length >= 4) {
        const size = buffer.readInt32LE(0);
        if (size < 10 || size > 1048576) { finish({ success: false, error: "RCON_BAD_PACKET" }); return; }
        if (buffer.length < size + 4) return;
        const packet = buffer.subarray(4, size + 4);
        buffer = buffer.subarray(size + 4);
        const id = packet.readInt32LE(0);
        const type = packet.readInt32LE(4);
        const body = packet.subarray(8, Math.max(8, packet.length - 2)).toString("utf8");
        if (type === 2) {
          if (id === -1) { finish({ success: false, error: "RCON_AUTH_FAILED" }); return; }
          if (!authed) {
            authed = true;
            socket.write(buildPacket(CMD_ID, 2, command));
          }
          continue;
        }
        if (type === 0) {
          // Ignore the empty pre-auth RESPONSE_VALUE some servers emit.
          if (!authed) continue;
          if (id === CMD_ID) {
            response += body;
            finish({ success: true, output: response.trim() });
            return;
          }
        }
      }
    }
    socket.on("connect", () => socket.write(buildPacket(AUTH_ID, 3, password)));
    socket.on("data", (chunk: Buffer) => { buffer = Buffer.concat([buffer, chunk]); process(); });
    socket.on("error", (err: Error) => finish({ success: false, error: err.message }));
    socket.on("close", () => {
      if (authed) finish({ success: true, output: response.trim() });
      else finish({ success: false, error: "RCON_CONNECTION_CLOSED" });
    });
  });
}
export async function sendRconCommand(
  serverId: string,
  command: string,
  delayMs = 500
): Promise<RconResult> {
  const cmd = String(command ?? "").trim();
  if (!cmd) return { success: false, error: "EMPTY_COMMAND" };
  if (!isRconTemplateSafe(cmd)) return { success: false, error: "UNSAFE_RCON_COMMAND" };
  const [row] = await db.select().from(servers).where(eq(servers.id, serverId)).limit(1);
  if (!row) return { success: false, error: "SERVER_NOT_FOUND" };
  const host = String(row.address ?? "").trim();
  const port = Number(row.port ?? 0);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
    return { success: false, error: "RCON_ENDPOINT_INVALID" };
  }
  const password = resolveRconPassword(row.rconPassword);
  if (!password) return { success: false, error: "RCON_NOT_CONFIGURED" };
  await sleep(Math.max(0, Math.min(5000, Number(delayMs) || 0)));
  return exec(host, port, password, cmd);
}
`;
bk("src/lib/rcon-compat.ts"); wr("src/lib/rcon-compat.ts", RCON);
out.push("rcon-compat.ts: real columns, auth handshake fixed, allowlist, tolerant password decode");
const ADMINAUTH = `import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { resolveAdmin } from "@/lib/admin";
export async function requireAdmin() {
  const user = await getCheckedSessionUser();
  if (!user) return { ok: false as const, status: 401, error: "UNAUTHORIZED" };
  if (!(await resolveAdmin(user))) return { ok: false as const, status: 403, error: "FORBIDDEN" };
  return { ok: true as const, status: 200, error: "", user };
}
`;
bk("src/lib/admin-auth.ts"); wr("src/lib/admin-auth.ts", ADMINAUTH);
out.push("admin-auth.ts: next-auth mock removed, unified on resolveAdmin");
const ADMINSRV = `import { redirect } from "next/navigation";
import { desc, sql } from "drizzle-orm";
import AdminServersClient from "@/components/admin/AdminServersClient";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { resolveAdmin } from "@/lib/admin";
import { db } from "../../../packages/db/src/client";
import { servers, games } from "../../../packages/db/src/schema";
export const dynamic = "force-dynamic";
export const metadata = { title: "Admin / Servers - GAMEPORT", robots: { index: false } };
export default async function Page() {
  const user = await getCheckedSessionUser();
  if (!user) redirect("/login?next=/admin/servers");
  if (!(await resolveAdmin(user))) redirect("/dashboard");
  const [serverRows, gameRows] = await Promise.all([
    db.select().from(servers).orderBy(desc(servers.createdAt)).limit(50),
    db.select({ id: games.id, name: games.name }).from(games).orderBy(games.name),
  ]);
  const [cnt] = await db.select({ c: sql<number>\`count(*)::int\` }).from(servers);
  return (
    <AdminServersClient
      initialServers={serverRows as never}
      games={gameRows}
      initialTotal={Number(cnt?.c ?? 0)}
    />
  );
}
`;
bk("app/admin/servers/page.tsx"); wr("app/admin/servers/page.tsx", ADMINSRV);
out.push("admin/servers page: real session guard, no dead signin redirect, real total count");
patch("src/lib/delivery.ts", [
  ['import { withRcon } from "./rcon";', 'import { withRcon } from "./rcon";\nimport { resolveRconPassword } from "./rcon-compat";'],
  ["const password = decryptRcon(srv.rconPassword);", 'const password = resolveRconPassword(srv.rconPassword);\n  if (!password) throw new Error("rcon_not_configured");'],
  ["await withRcon(srv.address, srv.queryPort ?? srv.port, password, async (c) => {", "await withRcon(srv.address, srv.port, password, async (c) => {"],
], [
  [/import \{ createDecipheriv \} from "node:crypto";\r?\n/, ""],
  [/const ENC_KEY = process\.env\.RCON_ENCRYPTION_KEY;\r?\n/, ""],
  [/function decryptRcon\(ciphertext: string\): string \{[\s\S]*?\r?\n\}\r?\n/, ""],
]);
patch("app/api/v1.1/shop/checkout/route.ts", [
  ['if (!(await isOwnerOfServer(user.id, body.data.serverId))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });', "// buyers purchase; ownership is enforced only on product CRUD"],
  ['import { isOwnerOfServer } from "@/lib/claims";\n', ""],
]);
patch("app/api/v1.1/shop/credits/products/route.ts", [
  ['import { listProducts } from "@/lib/shop-engine";', 'import { listProducts } from "@/lib/shop-engine";\nimport { isRconTemplateSafe } from "@/lib/shop";'],
  ["const b = parsed.data;", 'const b = parsed.data;\n  if (!isRconTemplateSafe(b.rconCommand)) {\n    return NextResponse.json({ error: "UNSAFE_RCON_TEMPLATE" }, { status: 400 });\n  }'],
]);
patch("app/api/v1.1/shop/products/route.ts", [
  ['import { isOwnerOfServer } from "@/lib/claims";', 'import { isOwnerOfServer } from "@/lib/claims";\nimport { isRconTemplateSafe } from "@/lib/shop";'],
  ["await db.insert(products).values({", 'if (!isRconTemplateSafe(b.data.rconCommand)) return NextResponse.json({ error: "UNSAFE_RCON_TEMPLATE" }, { status: 400 });\n  await db.insert(products).values({'],
]);
function used(needle){
  const hits=[];
  const walk=d=>{ if(!fs.existsSync(d))return;
    for(const e of fs.readdirSync(d,{withFileTypes:true})){
      const f=path.join(d,e.name);
      if(e.isDirectory()){ if(e.name!=="node_modules") walk(f); }
      else if(/\.(ts|tsx|mjs|cjs)$/.test(e.name) && fs.readFileSync(f,"utf8").includes(needle)) hits.push(path.relative(R,f).replace(/\\/g,"/"));
    }};
  ["app","src","lib","components","packages","workers","tests","e2e","scripts"].forEach(r=>walk(path.join(R,r)));
  return hits;
}
const mockRefs = used('from "@/lib/auth"').filter(f => f !== "src/lib/auth.ts");
if (mockRefs.length === 0 && fs.existsSync(P("src/lib/auth.ts"))) {
  bk("src/lib/auth.ts"); fs.unlinkSync(P("src/lib/auth.ts"));
  out.push("deleted src/lib/auth.ts (unconditional admin mock provider)");
} else if (mockRefs.length) {
  warn.push("kept src/lib/auth.ts, still imported by: " + mockRefs.join(", "));
}
console.log("\n=== APPLIED ===");
out.forEach(x=>console.log("  OK  "+x));
if(warn.length){ console.log("\n=== WARNINGS ==="); warn.forEach(x=>console.log("  !!  "+x)); }
console.log("");