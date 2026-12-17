import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });
import fs from "node:fs";
import path from "node:path";
import { probeA2s, type A2sTarget, type A2sOutcome } from "../../src/lib/diag/a2s-probe";
import { describeError } from "../../src/lib/diag/report";
const watchdog = setTimeout(() => { console.error("watchdog"); process.exit(3); }, 120_000);
const TARGETS: A2sTarget[] = [
  { label: "Rustopia EU", type: "rust", host: "176.118.33.7", port: 28015 },
  { label: "Rusty Moose EU Small", type: "rust", host: "205.178.168.211", port: 28010 },
  { label: "Blackrock DayZ", type: "dayz", host: "95.156.230.29", port: 2302 },
  { label: "KarmaKrew Krasna", type: "dayz", host: "193.25.252.51", port: 2402 },
  { label: "Legacy Roleplay gmod", type: "garrysmod", host: "95.135.1.16", port: 27015 },
  { label: "SoftRP gmod", type: "garrysmod", host: "46.174.53.244", port: 27016 },
];
async function main(): Promise<void> {
  const outcomes: A2sOutcome[] = [];
  for (const t of TARGETS) {
    const o = await probeA2s(t, 6000);
    outcomes.push(o);
    console.log((o.ok ? "OK   " : "FAIL ") + o.label + " " + o.endpoint + " " + String(o.elapsedMs) + "ms" + (o.ok ? " ping=" + String(o.ping) + " players=" + String(o.players) + "/" + String(o.maxPlayers) : ""));
    if (!o.ok && o.error) console.log(o.error);
  }
  const ok = outcomes.filter((o) => o.ok).length;
  const L: string[] = [];
  L.push("# A2S probe - LOCAL machine");
  L.push("");
  L.push("Generated: " + new Date().toISOString());
  L.push("success " + String(ok) + " / " + String(outcomes.length));
  L.push("");
  L.push("| target | type | endpoint | ok | ms | ping | players | max |");
  L.push("|---|---|---|---|---|---|---|---|");
  for (const o of outcomes) {
    L.push("| " + o.label + " | " + o.type + " | " + o.endpoint + " | " + String(o.ok) + " | " + String(o.elapsedMs) + " | " + String(o.ping) + " | " + String(o.players) + " | " + String(o.maxPlayers) + " |");
  }
  L.push("");
  L.push("## Errors");
  L.push("");
  for (const o of outcomes) {
    if (o.error) { L.push("### " + o.label); L.push(""); L.push("```text"); L.push(o.error); L.push("```"); L.push(""); }
  }
  L.push("## Next");
  L.push("");
  L.push("Deploy, then call the Vercel probe with the same targets. If local OK and Vercel FAIL with timeout, UDP egress is blocked on Vercel and the poller must run on GitHub Actions.");
  fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), "docs", "A2S-PROBE-LOCAL.md"), L.join("\n") + "\n", "utf8");
  fs.writeFileSync(path.join(process.cwd(), "logs", "a2s-local.json"), JSON.stringify(outcomes, null, 2) + "\n", "utf8");
  console.log("LOCAL A2S success=" + String(ok) + "/" + String(outcomes.length));
}
main()
  .catch((e: unknown) => { console.error(describeError(e)); process.exitCode = 1; })
  .finally(() => { clearTimeout(watchdog); });