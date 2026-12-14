import net from "node:net";
import { eq } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { servers } from "../../packages/db/src/schema";
import * as rconModule from "./rcon";
export type RconResult = {
  success: boolean;
  output?: string;
  error?: string;
};
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
function normalizeRconResult(res: unknown): RconResult | null {
  if (res == null) return null;
  if (typeof res === "string") {
    return { success: true, output: res };
  }
  if (typeof res === "object") {
    const obj = res as Record<string, unknown>;
    if ("success" in obj) {
      return {
        success: Boolean(obj.success),
        output: obj.output == null ? undefined : String(obj.output),
        error: obj.error == null ? undefined : String(obj.error),
      };
    }
    if ("output" in obj) {
      return { success: true, output: String(obj.output) };
    }
    if ("error" in obj) {
      return { success: false, error: String(obj.error) };
    }
  }
  return { success: Boolean(res), output: String(res) };
}
async function getServerRow(serverId: string): Promise<any | null> {
  const [row] = await db
    .select()
    .from(servers)
    .where(eq(servers.id, serverId))
    .limit(1);
  return row ?? null;
}
async function tryExistingRcon(row: any, command: string, delayMs: number): Promise<RconResult | null> {
  const mod = rconModule as any;
  const names = ["sendRconCommand", "sendRcon", "execRcon", "runRcon", "send"];
  for (const name of names) {
    const fn = mod[name];
    if (typeof fn !== "function") continue;
    try {
      let res: unknown;
      if (fn.length >= 4) {
        const host = String(row?.ip ?? "");
        const gamePort = Number(row?.port ?? 0);
        const rconPort = Number(row?.rconPort ?? (gamePort > 0 ? gamePort + 1 : 0));
        const password = String(row?.rconPassword ?? "");
        res = await fn(host, rconPort, password, command);
      } else if (fn.length === 3) {
        res = await fn(row?.id, command, delayMs);
      } else if (fn.length === 2) {
        res = await fn(row?.id, command);
      } else if (fn.length === 1) {
        res = await fn({
          serverId: row?.id,
          host: row?.ip,
          port: Number(row?.rconPort ?? (Number(row?.port ?? 0) + 1)),
          password: row?.rconPassword,
          command,
          delayMs,
        });
      } else {
        res = await fn();
      }
      const normalized = normalizeRconResult(res);
      if (normalized) return normalized;
    } catch (err) {
      const msg = errorMessage(err);
      // If this looks like an adapter/signature mismatch, try next export.
      if (/Cannot read|not a function|Unexpected|Invalid|argument|undefined/i.test(msg)) {
        continue;
      }
      return { success: false, error: msg };
    }
  }
  if (typeof mod.default === "function") {
    try {
      let res: unknown;
      if (mod.default.length >= 4) {
        const host = String(row?.ip ?? "");
        const gamePort = Number(row?.port ?? 0);
        const rconPort = Number(row?.rconPort ?? (gamePort > 0 ? gamePort + 1 : 0));
        const password = String(row?.rconPassword ?? "");
        res = await mod.default(host, rconPort, password, command);
      } else if (mod.default.length === 3) {
        res = await mod.default(row?.id, command, delayMs);
      } else if (mod.default.length === 2) {
        res = await mod.default(row?.id, command);
      } else if (mod.default.length === 1) {
        res = await mod.default({
          serverId: row?.id,
          host: row?.ip,
          port: Number(row?.rconPort ?? (Number(row?.port ?? 0) + 1)),
          password: row?.rconPassword,
          command,
          delayMs,
        });
      } else {
        res = await mod.default();
      }
      const normalized = normalizeRconResult(res);
      if (normalized) return normalized;
    } catch (err) {
      return { success: false, error: errorMessage(err) };
    }
  }
  return null;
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
async function rawSourceRconWithRow(row: any, command: string, delayMs: number): Promise<RconResult> {
  const host = String(row?.ip ?? "");
  const gamePort = Number(row?.port ?? 0);
  const rconPort = Number(row?.rconPort ?? (gamePort > 0 ? gamePort + 1 : 0));
  const password = String(row?.rconPassword ?? "");
  if (!host || !rconPort) {
    return { success: false, error: "Интеграция временно недоступна. Попробуй позже." };
  }
  if (!password) {
    return { success: false, error: "Интеграция временно недоступна. Попробуй позже." };
  }
  await sleep(delayMs);
  return new Promise<RconResult>((resolve) => {
    let settled = false;
    let buffer = Buffer.alloc(0);
    let response = "";
    let loginSent = false;
    const requestId = 1;
    const socket = net.createConnection({ host, port: rconPort });
    const timer = setTimeout(() => finish({ success: false, error: "Интеграция временно недоступна. Попробуй позже." }), 8000);
    function finish(result: RconResult) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        socket.destroy();
      } catch {}
      resolve(result);
    }
    function send(type: number, body: string) {
      socket.write(buildPacket(requestId, type, body));
    }
    function process() {
      while (buffer.length >= 4) {
        const size = buffer.readInt32LE(0);
        if (size < 10 || size > 1_048_576) {
          finish({ success: false, error: "Интеграция временно недоступна. Попробуй позже." });
          return;
        }
        if (buffer.length < size + 4) return;
        const packet = buffer.subarray(4, size + 4);
        buffer = buffer.subarray(size + 4);
        const id = packet.readInt32LE(0);
        const type = packet.readInt32LE(4);
        const body = packet.subarray(8, Math.max(8, packet.length - 2)).toString("utf8");
        if (type === 2) {
          if (id === -1) {
            finish({ success: false, error: "Интеграция временно недоступна. Попробуй позже." });
            return;
          }
          if (!loginSent) {
            loginSent = true;
            send(2, command);
          }
        } else if (type === 0) {
          response += body;
          if (id !== -2) {
            finish({ success: true, output: response.trim() });
            return;
          }
        }
      }
    }
    socket.on("connect", () => send(3, password));
    socket.on("data", (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      process();
    });
    socket.on("error", (err: Error) => {
      finish({ success: false, error: err.message });
    });
    socket.on("close", () => {
      if (response.trim()) {
        finish({ success: true, output: response.trim() });
      } else {
        finish({ success: false, error: "Интеграция временно недоступна. Попробуй позже." });
      }
    });
  });
}
export async function sendRconCommand(
  serverId: string,
  command: string,
  delayMs = 500
): Promise<RconResult> {
  const row = await getServerRow(serverId);
  if (!row) {
    return { success: false, error: "SERVER_NOT_FOUND" };
  }
  const existing = await tryExistingRcon(row, command, delayMs);
  if (existing) return existing;
  return rawSourceRconWithRow(row, command, delayMs);
}