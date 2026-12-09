import { createConnection, Socket } from "node:net";
const SERVERDATA_AUTH = 3, SERVERDATA_AUTH_RESP = 2, SERVERDATA_CMD = 2, SERVERDATA_RESP = 0;
export class RconClient {
  private sock!: Socket; private reqId = 1; private authed = false;
  constructor(private host: string, private port: number, private password: string) {}
  async connect(): Promise<void> {
    return new Promise((res, rej) => {
      this.sock = createConnection({ host: this.host, port: this.port });
      this.sock.once("connect", () => res());
      this.sock.once("error", rej);
      this.sock.setTimeout(5000, () => rej(new Error("timeout")));
    });
  }
  private async send(type: number, body: string): Promise<{ id: number; type: number; body: string }> {
    const id = this.reqId++;
    const bodyBuf = Buffer.from(body, "utf8");
    const pkt = Buffer.alloc(14 + bodyBuf.length);
    pkt.writeInt32LE(10 + bodyBuf.length, 0);
    pkt.writeInt32LE(id, 4); pkt.writeInt32LE(type, 8);
    bodyBuf.copy(pkt, 12); pkt.writeInt16LE(0, 12 + bodyBuf.length);
    return new Promise((res, rej) => {
      const on = (data: Buffer) => {
        let off = 0;
        while (off + 12 <= data.length) {
          const size = data.readInt32LE(off);
          if (off + 4 + size > data.length) break;
          const rid = data.readInt32LE(off + 4);
          const t = data.readInt32LE(off + 8);
          const b = data.subarray(off + 12, off + 4 + size - 2).toString("utf8");
          if (rid === id || (type === SERVERDATA_AUTH && rid === -1)) {
            this.sock.off("data", on);
            res({ id: rid, type: t, body: b });
            return;
          }
          off += 4 + size;
        }
      };
      this.sock.on("data", on);
      this.sock.write(pkt);
      setTimeout(() => { this.sock.off("data", on); rej(new Error("response_timeout")); }, 6000);
    });
  }
  async auth(): Promise<void> {
    const r = await this.send(SERVERDATA_AUTH, this.password);
    if (r.id === -1) throw new Error("rcon_auth_failed");
    this.authed = true;
  }
  async command(cmd: string): Promise<string> {
    if (!this.authed) await this.auth();
    const r = await this.send(SERVERDATA_CMD, cmd);
    return r.body;
  }
  async close() { try { this.sock.end(); } catch {} }
}
export async function withRcon<T>(host: string, port: number, password: string, fn: (c: RconClient) => Promise<T>): Promise<T> {
  const c = new RconClient(host, port, password);
  await c.connect(); try { return await fn(c); } finally { await c.close(); }
}