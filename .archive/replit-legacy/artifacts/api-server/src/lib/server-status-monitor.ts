import { lookup } from "node:dns/promises";
import dgram from "node:dgram";
import net from "node:net";
import { performance } from "node:perf_hooks";
import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import { db, serverStatusSnapshotsTable } from "@workspace/db";
import type {
  ServerMetricHistoryResponseRange,
  ServerMetric,
  ServerMetricSnapshot,
} from "@workspace/api-zod";
import { logger } from "./logger";

type Protocol = "source" | "minecraft-java" | "unsupported";
type StatusTarget = {
  slug: string;
  host: string;
  port: number;
  approved: boolean;
  protocol: Protocol;
};

// This server-owned allowlist is the only source of outbound status probes.
// API callers can request metrics by slug, but cannot supply a host or port.
const statusTargets: StatusTarget[] = [
  {
    slug: "northstar-rust",
    host: "play.northstar.gg",
    port: 28017,
    approved: true,
    protocol: "source",
  },
  {
    slug: "iron-frontier",
    host: "connect.ironfrontier.ru",
    port: 28017,
    approved: true,
    protocol: "source",
  },
  {
    slug: "ashen-kingdom",
    host: "mc.ashenkingdom.ru",
    port: 25565,
    approved: true,
    protocol: "minecraft-java",
  },
  {
    slug: "black-ice",
    host: "dayz.blackice.net",
    port: 2302,
    approved: false,
    protocol: "unsupported",
  },
  {
    slug: "redline-tactics",
    host: "cs.redline.zone",
    port: 27015,
    approved: true,
    protocol: "source",
  },
  {
    slug: "wild-haven",
    host: "ark.wildhaven.ru",
    port: 7777,
    approved: true,
    protocol: "unsupported",
  },
];

const targetBySlug = new Map(statusTargets.map((target) => [target.slug, target]));
const rangeMilliseconds: Record<ServerMetricHistoryResponseRange, number> = {
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};
const pollIntervalMs = 5 * 60 * 1000;
const probeTimeoutMs = 3500;
const retentionMs = 90 * 24 * 60 * 60 * 1000;

type ProbeResult = {
  onlinePlayers: number;
  maxPlayers: number;
  latencyMs: number;
};

function emptyMetric(
  slug: string,
  reason: NonNullable<ServerMetric["reason"]>,
): ServerMetric {
  return {
    serverSlug: slug,
    state: "no_data",
    reason,
    available: null,
    onlinePlayers: null,
    maxPlayers: null,
    latencyMs: null,
    sampledAt: null,
  };
}

function isPublicIpv4(address: string): boolean {
  if (net.isIP(address) !== 4) return false;

  const octets = address.split(".").map(Number);
  const [first, second, third] = octets;

  if (octets.length !== 4 || octets.some((octet) => octet < 0 || octet > 255)) {
    return false;
  }

  return !(
    first === 0 ||
    first === 10 ||
    first === 127 ||
    first >= 224 ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 &&
      ((second === 0 && (third === 0 || third === 2)) || second === 168)) ||
    (first === 192 && second === 88 && third === 99) ||
    (first === 198 &&
      (second === 18 || second === 19 || (second === 51 && third === 100))) ||
    (first === 203 && second === 0 && third === 113)
  );
}

async function resolvePublicAddress(host: string): Promise<string> {
  if (net.isIP(host) === 4) {
    if (!isPublicIpv4(host)) throw new Error("Target address is not public");
    return host;
  }

  if (net.isIP(host) !== 0 || host.length > 253) {
    throw new Error("Invalid monitor hostname");
  }

  let timeout: NodeJS.Timeout | undefined;
  const records = await Promise.race([
    lookup(host, { all: true, family: 4, verbatim: true }),
    new Promise<never>((_, reject) => {
      timeout = setTimeout(
        () => reject(new Error("DNS lookup timed out")),
        probeTimeoutMs,
      );
    }),
  ]).finally(() => clearTimeout(timeout));

  if (records.length === 0 || records.some(({ address }) => !isPublicIpv4(address))) {
    throw new Error("Target hostname did not resolve to public IPv4 addresses");
  }

  return records[0].address;
}

function encodeVarInt(value: number): Buffer {
  const bytes: number[] = [];
  let remaining = value >>> 0;

  do {
    let byte = remaining & 0x7f;
    remaining >>>= 7;
    if (remaining !== 0) byte |= 0x80;
    bytes.push(byte);
  } while (remaining !== 0);

  return Buffer.from(bytes);
}

function readVarInt(buffer: Buffer, start = 0): { value: number; bytes: number } | null {
  let value = 0;

  for (let index = 0; index < 5; index += 1) {
    const offset = start + index;
    if (offset >= buffer.length) return null;

    const byte = buffer[offset];
    value |= (byte & 0x7f) << (7 * index);
    if ((byte & 0x80) === 0) return { value, bytes: index + 1 };
  }

  throw new Error("Invalid Minecraft status packet");
}

function createMinecraftRequest(host: string, port: number): Buffer {
  const address = Buffer.from(host, "utf8");
  if (address.length > 255) throw new Error("Invalid Minecraft hostname");

  const portBuffer = Buffer.alloc(2);
  portBuffer.writeUInt16BE(port);
  const handshake = Buffer.concat([
    encodeVarInt(0),
    encodeVarInt(47),
    encodeVarInt(address.length),
    address,
    portBuffer,
    encodeVarInt(1),
  ]);
  const handshakePacket = Buffer.concat([encodeVarInt(handshake.length), handshake]);
  const statusRequest = Buffer.from([1, 0]);
  return Buffer.concat([handshakePacket, statusRequest]);
}

function parseMinecraftResponse(buffer: Buffer): Omit<ProbeResult, "latencyMs"> | null {
  const frame = readVarInt(buffer);
  if (!frame) return null;
  if (frame.value > 65536) throw new Error("Minecraft status packet is too large");
  if (buffer.length < frame.bytes + frame.value) return null;

  const packet = buffer.subarray(frame.bytes, frame.bytes + frame.value);
  const packetId = readVarInt(packet);
  if (!packetId || packetId.value !== 0) {
    throw new Error("Unexpected Minecraft status response");
  }

  const jsonLength = readVarInt(packet, packetId.bytes);
  if (!jsonLength) throw new Error("Incomplete Minecraft status response");
  const jsonStart = packetId.bytes + jsonLength.bytes;
  const jsonEnd = jsonStart + jsonLength.value;
  if (jsonEnd > packet.length) throw new Error("Incomplete Minecraft status response");

  const response = JSON.parse(packet.toString("utf8", jsonStart, jsonEnd)) as {
    players?: { online?: unknown; max?: unknown };
  };
  const onlinePlayers = response.players?.online;
  const maxPlayers = response.players?.max;

  if (
    !Number.isInteger(onlinePlayers) ||
    !Number.isInteger(maxPlayers) ||
    (onlinePlayers as number) < 0 ||
    (maxPlayers as number) < 0
  ) {
    throw new Error("Minecraft status did not include player counts");
  }

  return {
    onlinePlayers: onlinePlayers as number,
    maxPlayers: maxPlayers as number,
  };
}

async function queryMinecraft(
  address: string,
  host: string,
  port: number,
): Promise<ProbeResult> {
  const startedAt = performance.now();

  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: address, port });
    let buffer = Buffer.alloc(0);
    let settled = false;
    const finish = (error?: Error, result?: ProbeResult) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (error) reject(error);
      else if (result) resolve(result);
      else reject(new Error("Empty Minecraft status response"));
    };

    socket.setTimeout(probeTimeoutMs, () =>
      finish(new Error("Minecraft status probe timed out")),
    );
    socket.once("error", (error) => finish(error));
    socket.once("connect", () => socket.write(createMinecraftRequest(host, port)));
    socket.on("data", (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      if (buffer.length > 65536) {
        finish(new Error("Minecraft status response is too large"));
        return;
      }

      try {
        const result = parseMinecraftResponse(buffer);
        if (result) {
          finish(undefined, {
            ...result,
            latencyMs: Math.max(0, Math.round(performance.now() - startedAt)),
          });
        }
      } catch (error) {
        finish(error instanceof Error ? error : new Error("Invalid status response"));
      }
    });
  });
}

const sourceQuery = Buffer.from([
  0xff, 0xff, 0xff, 0xff, 0x54,
  ...Buffer.from("Source Engine Query", "ascii"),
  0x00,
]);

function readSourceString(packet: Buffer, offset: number): { value: string; next: number } {
  const end = packet.indexOf(0, offset);
  if (end < 0) throw new Error("Malformed Source status response");
  return { value: packet.toString("utf8", offset, end), next: end + 1 };
}

function parseSourceResponse(packet: Buffer): Omit<ProbeResult, "latencyMs"> {
  if (
    packet.length < 6 ||
    packet.readInt32LE(0) !== -1 ||
    packet[4] !== 0x49
  ) {
    throw new Error("Unexpected Source status response");
  }

  let offset = 6;
  for (let field = 0; field < 4; field += 1) {
    offset = readSourceString(packet, offset).next;
  }

  if (offset + 5 > packet.length) throw new Error("Incomplete Source status response");
  offset += 2; // App ID
  const onlinePlayers = packet[offset];
  const maxPlayers = packet[offset + 1];
  if (!Number.isInteger(onlinePlayers) || !Number.isInteger(maxPlayers)) {
    throw new Error("Source status did not include player counts");
  }

  return { onlinePlayers, maxPlayers };
}

async function querySource(address: string, port: number): Promise<ProbeResult> {
  const socket = dgram.createSocket("udp4");
  const startedAt = performance.now();

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error?: Error, result?: ProbeResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      try {
        socket.close();
      } catch {
        // The socket can already be closed after a send failure.
      }
      if (error) reject(error);
      else if (result) resolve(result);
      else reject(new Error("Empty Source status response"));
    };
    const timeout = setTimeout(
      () => finish(new Error("Source status probe timed out")),
      probeTimeoutMs,
    );

    socket.once("error", (error) => finish(error));
    socket.on("message", (packet) => {
      try {
        if (
          packet.length >= 9 &&
          packet.readInt32LE(0) === -1 &&
          packet[4] === 0x41
        ) {
          const retry = Buffer.concat([sourceQuery, packet.subarray(5, 9)]);
          socket.send(retry, port, address, (error) => {
            if (error) finish(error);
          });
          return;
        }

        const result = parseSourceResponse(packet);
        finish(undefined, {
          ...result,
          latencyMs: Math.max(0, Math.round(performance.now() - startedAt)),
        });
      } catch (error) {
        finish(error instanceof Error ? error : new Error("Invalid status response"));
      }
    });

    socket.send(sourceQuery, port, address, (error) => {
      if (error) finish(error);
    });
  });
}

async function probe(target: StatusTarget): Promise<ProbeResult> {
  const address = await resolvePublicAddress(target.host);
  if (target.protocol === "source") return querySource(address, target.port);
  if (target.protocol === "minecraft-java") {
    return queryMinecraft(address, target.host, target.port);
  }
  throw new Error("Unsupported game status protocol");
}

async function getLatest(slug: string) {
  const [snapshot] = await db
    .select()
    .from(serverStatusSnapshotsTable)
    .where(eq(serverStatusSnapshotsTable.serverSlug, slug))
    .orderBy(desc(serverStatusSnapshotsTable.sampledAt))
    .limit(1);
  return snapshot;
}

function mapSnapshot(snapshot: Awaited<ReturnType<typeof getLatest>>): ServerMetric | null {
  if (!snapshot) return null;
  return {
    serverSlug: snapshot.serverSlug,
    state: snapshot.available === true ? "online" : "no_data",
    reason: snapshot.available === true ? null : "probe_failed",
    available: snapshot.available,
    onlinePlayers: snapshot.onlinePlayers,
    maxPlayers: snapshot.maxPlayers,
    latencyMs: snapshot.latencyMs,
    sampledAt: snapshot.sampledAt,
  };
}

export async function getServerMetrics(): Promise<ServerMetric[]> {
  return Promise.all(
    statusTargets.map(async (target) => {
      if (!target.approved) return emptyMetric(target.slug, "not_approved");
      if (target.protocol === "unsupported") {
        return emptyMetric(target.slug, "unsupported_protocol");
      }

      const snapshot = await getLatest(target.slug);
      return mapSnapshot(snapshot) ?? emptyMetric(target.slug, "not_checked_yet");
    }),
  );
}

export async function getServerMetricHistory(
  slug: string,
  range: ServerMetricHistoryResponseRange,
): Promise<{
  current: ServerMetric;
  history: ServerMetricSnapshot[];
  range: ServerMetricHistoryResponseRange;
} | null> {
  const target = targetBySlug.get(slug);
  if (!target) return null;

  let current: ServerMetric;
  let history: ServerMetricSnapshot[] = [];

  if (!target.approved) {
    current = emptyMetric(slug, "not_approved");
  } else if (target.protocol === "unsupported") {
    current = emptyMetric(slug, "unsupported_protocol");
  } else {
    const latest = await getLatest(slug);
    current = mapSnapshot(latest) ?? emptyMetric(slug, "not_checked_yet");
    const from = new Date(Date.now() - rangeMilliseconds[range]);
    const snapshots = await db
      .select()
      .from(serverStatusSnapshotsTable)
      .where(
        and(
          eq(serverStatusSnapshotsTable.serverSlug, slug),
          gte(serverStatusSnapshotsTable.sampledAt, from),
        ),
      )
      .orderBy(asc(serverStatusSnapshotsTable.sampledAt));
    history = snapshots.map((snapshot) => ({
      sampledAt: snapshot.sampledAt,
      available: snapshot.available === true,
      onlinePlayers: snapshot.onlinePlayers,
      maxPlayers: snapshot.maxPlayers,
      latencyMs: snapshot.latencyMs,
    }));
  }

  return { current, history, range };
}

let pollTimer: NodeJS.Timeout | undefined;
let pollInProgress = false;
let lastPrunedAt = 0;

async function pollApprovedServers(): Promise<void> {
  if (pollInProgress) return;
  pollInProgress = true;

  try {
    for (const target of statusTargets) {
      if (!target.approved || target.protocol === "unsupported") continue;

      const sampledAt = new Date();
      try {
        const result = await probe(target);
        await db.insert(serverStatusSnapshotsTable).values({
          serverSlug: target.slug,
          state: "online",
          available: true,
          onlinePlayers: result.onlinePlayers,
          maxPlayers: result.maxPlayers,
          latencyMs: result.latencyMs,
          sampledAt,
        });
      } catch (error) {
        logger.warn({ err: error, serverSlug: target.slug }, "Server status probe failed");
        await db.insert(serverStatusSnapshotsTable).values({
          serverSlug: target.slug,
          state: "no_data",
          available: false,
          onlinePlayers: null,
          maxPlayers: null,
          latencyMs: null,
          sampledAt,
        });
      }
    }

    if (Date.now() - lastPrunedAt >= 24 * 60 * 60 * 1000) {
      const retentionCutoff = new Date(Date.now() - retentionMs);
      await db
        .delete(serverStatusSnapshotsTable)
        .where(lt(serverStatusSnapshotsTable.sampledAt, retentionCutoff));
      lastPrunedAt = Date.now();
    }
  } catch (error) {
    logger.error({ err: error }, "Server status monitoring cycle failed");
  } finally {
    pollInProgress = false;
  }
}

export function startServerStatusMonitor(): void {
  if (pollTimer) return;

  void pollApprovedServers();
  pollTimer = setInterval(() => void pollApprovedServers(), pollIntervalMs);
  pollTimer.unref();
}
