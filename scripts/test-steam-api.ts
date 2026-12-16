import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
async function main() {
  const key = process.env.AUTH_STEAM_API_KEY;
  if (!key) {
    console.log("NO_KEY");
    process.exit(1);
  }
  const u = new URL("https://api.steampowered.com/IGameServersService/GetServerList/v1/");
  u.searchParams.set("key", key);
  u.searchParams.set("filter", "\\appid\\730");
  u.searchParams.set("limit", "1");
  try {
    const res = await fetch(u, { signal: AbortSignal.timeout(15000) });
    const text = await res.text();
    console.log("STEAM_STATUS=" + res.status);
    if (res.ok) {
      try {
        const j = JSON.parse(text);
        const servers = j?.response?.servers ?? [];
        console.log("STEAM_SERVERS=" + servers.length);
        if (servers[0]) console.log("SAMPLE=" + JSON.stringify(servers[0]).slice(0, 300));
      } catch {
        console.log("STEAM_PARSE_FAIL");
        console.log("BODY=" + text.slice(0, 300));
      }
    } else {
      console.log("STEAM_BODY=" + text.slice(0, 500));
    }
  } catch (e: any) {
    console.log("STEAM_FETCH_ERR=" + String(e?.message ?? e));
  }
  process.exit(0);
}
main();