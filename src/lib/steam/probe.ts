const KEY_ENV = "AUTH_STEAM_API_KEY";

/**
 * Resolve a single server's live name via Steam Web API (HTTPS).
 * Unlike gamedig/UDP this runs on Vercel serverless.
 * Returns ok=false when the key is missing or the server is not indexed by Steam.
 */
export async function probeSteamServerByName(
  address: string,
  port: number,
  queryPort: number | null
): Promise<{ ok: boolean; name: string | null; error: string | null }> {
  const key = (process.env[KEY_ENV] ?? "").trim();
  if (!key) return { ok: false, name: null, error: "STEAM_KEY_MISSING" };

  const q = queryPort && queryPort > 0 ? queryPort : port;
  const addr = address + ":" + String(q);

  try {
    const url =
      "https://api.steampowered.com/IGameServersService/GetServerDetails/v1/?key=" +
      encodeURIComponent(key) +
      "&address=" +
      encodeURIComponent(addr);
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) return { ok: false, name: null, error: "STEAM_HTTP_" + r.status };
    const j = (await r.json()) as {
      response?: { servers?: Array<{ name?: string }> };
    };
    const srv = j?.response?.servers?.[0];
    if (!srv) return { ok: false, name: null, error: "STEAM_SERVER_NOT_INDEXED" };
    return {
      ok: true,
      name: typeof srv.name === "string" ? srv.name : null,
      error: null,
    };
  } catch {
    return { ok: false, name: null, error: "STEAM_FETCH_FAILED" };
  }
}