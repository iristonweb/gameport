import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import https from "node:https";
interface SteamServer {
  addr?: string;
  port?: number;
  name?: string;
  map?: string;
  players?: number;
  maxplayers?: number;
  gamemode?: string;
  version?: string;
}
interface SteamResponse {
  response?: {
    servers?: SteamServer[];
  };
}
function getJson(url: string): Promise<SteamResponse> {
  return new Promise((resolve, reject) => {
    const req = https.get(url, (res) => {
      const status = res.statusCode ?? 0;
      if (status < 200 || status >= 300) {
        reject(new Error("HTTP_" + String(status)));
        return;
      }
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        data += String(chunk);
      });
      res.on("end", () => {
        try {
          resolve(JSON.parse(data) as SteamResponse);
        } catch (e) {
          reject(e);
        }
      });
      res.on("error", reject);
    });
    req.setTimeout(20000, () => {
      req.destroy(new Error("STEAM_TIMEOUT"));
    });
    req.on("error", reject);
  });
}
function clean(v: unknown): string {
  if (v == null) return "";
  return String(v).replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
}
async function main(): Promise<void> {
  const key = (process.env.AUTH_STEAM_API_KEY ?? "").trim();
  if (!key) {
    console.log("NO_STEAM_KEY");
    console.log("TOTAL_CANDIDATES=0");
    return;
  }
  const apps = [
    { name: "cs2", appId: 730 },
    { name: "rust", appId: 252490 },
    { name: "dayz", appId: 221100 },
  ];
  let total = 0;
  for (const app of apps) {
    // Правильный фильтр Steam: appid, а не app_id.
    const url =
      "https://api.steampowered.com/IGameServersService/GetServerList/v1/" +
      `?filter=appid%3A${String(app.appId)}` +
      "&limit=5" +
      "&key=" + encodeURIComponent(key);
    try {
      const resp = await getJson(url);
      const servers = resp.response?.servers ?? [];
      total += servers.length;
      console.log(`${app.name} appid=${String(app.appId)} count=${String(servers.length)}`);
      servers.slice(0, 3).forEach((s, i) => {
        console.log(
          `  sample[${String(i)}] name=${clean(s.name)} map=${clean(s.map)} players=${String(s.players ?? 0)}/${String(s.maxplayers ?? 0)} addr=${clean(s.addr)} port=${String(s.port ?? 0)}`
        );
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.log(`${app.name} appid=${String(app.appId)} ERROR=${msg}`);
    }
  }
  console.log("TOTAL_CANDIDATES=" + String(total));
}
main().catch((e: unknown) => {
  const msg = e instanceof Error ? e.message : String(e);
  console.error("STEAM_PROBE_FATAL=" + msg);
  console.log("TOTAL_CANDIDATES=0");
  process.exitCode = 1;
});