import ipaddr from "ipaddr.js";
import { describeError } from "./report";
export interface A2sTarget {
  type: string;
  host: string;
  port: number;
  label?: string;
}
export interface A2sOutcome {
  label: string;
  type: string;
  endpoint: string;
  ok: boolean;
  elapsedMs: number;
  ping: number | null;
  name: string | null;
  map: string | null;
  players: number | null;
  maxPlayers: number | null;
  error: string | null;
}
export function isPublicIp(host: string): boolean {
  try {
    const parsed = ipaddr.process(host);
    return parsed.range() === "unicast";
  } catch {
    return false;
  }
}
export async function probeA2s(target: A2sTarget, timeoutMs = 6000): Promise<A2sOutcome> {
  const endpoint = target.host + ":" + String(target.port);
  const label = target.label ?? endpoint;
  const started = Date.now();
  const base: A2sOutcome = {
    label, type: target.type, endpoint, ok: false, elapsedMs: 0,
    ping: null, name: null, map: null, players: null, maxPlayers: null, error: null,
  };
  if (!isPublicIp(target.host)) {
    return { ...base, elapsedMs: Date.now() - started, error: "HOST_NOT_PUBLIC_IP" };
  }
  if (!Number.isInteger(target.port) || target.port < 1 || target.port > 65535) {
    return { ...base, elapsedMs: Date.now() - started, error: "INVALID_PORT" };
  }
  try {
    const mod: unknown = await import("gamedig");
    const GameDigCtor = (mod as { GameDig?: { query?: (o: Record<string, unknown>) => Promise<unknown> } }).GameDig;
    if (!GameDigCtor || typeof GameDigCtor.query !== "function") {
      return { ...base, elapsedMs: Date.now() - started, error: "GAMEDIG_API_UNAVAILABLE" };
    }
    const result = await GameDigCtor.query({
      type: target.type,
      host: target.host,
      port: target.port,
      socketTimeout: timeoutMs,
      attemptTimeout: timeoutMs + 1500,
      maxRetries: 0,
    });
    const r = result as Record<string, unknown>;
    const playersRaw = r.players;
    const playerCount = Array.isArray(playersRaw)
      ? playersRaw.length
      : typeof r.numplayers === "number" ? r.numplayers : null;
    return {
      ...base,
      ok: true,
      elapsedMs: Date.now() - started,
      ping: typeof r.ping === "number" ? r.ping : null,
      name: typeof r.name === "string" ? r.name : null,
      map: typeof r.map === "string" ? r.map : null,
      players: playerCount,
      maxPlayers: typeof r.maxplayers === "number" ? r.maxplayers : null,
    };
  } catch (error) {
    return { ...base, elapsedMs: Date.now() - started, error: describeError(error) };
  }
}