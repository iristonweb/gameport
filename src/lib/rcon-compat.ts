import net from "node:net";
import { eq } from "drizzle-orm";
import { createDecipheriv } from "node:crypto";
import { db } from "../../packages/db/src/client";
import { servers, auditLogs } from "../../packages/db/src/schema";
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
  const port = Number(row.rconPort ?? row.port ?? 0);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
    return { success: false, error: "RCON_ENDPOINT_INVALID" };
  }
  const password = resolveRconPassword(row.rconPassword);
  if (!password) return { success: false, error: "RCON_NOT_CONFIGURED" };
  await sleep(Math.max(0, Math.min(5000, Number(delayMs) || 0)));
  const result = await exec(host, port, password, cmd);
  try {
    await db.insert(auditLogs).values({
      action: "rcon.command",
      entity: "server",
      entityId: serverId,
      details: { command: cmd, success: result.success, error: result.error ?? null, output: (result.output ?? "").slice(0, 500) },
    });
  } catch {}
  return result;
}
