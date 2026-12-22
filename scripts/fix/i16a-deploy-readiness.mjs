import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const P = p => path.join(R, p);
const ex = p => fs.existsSync(P(p));
const rd = p => fs.readFileSync(P(p), "utf8");
const wr = (p, s) => {
  fs.mkdirSync(path.dirname(P(p)), { recursive: true });
  fs.writeFileSync(P(p), s, "utf8");
};
const nobom = s => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
const out = [];
const trackedSecrets = [];
for (const f of [".env", ".env.local", ".env.production", ".env.production.local"]) {
  if (ex(f)) trackedSecrets.push(f);
}
const envNames = ex(".env.local")
  ? [...nobom(rd(".env.local")).matchAll(/^\s*([A-Z0-9_]+)\s*=/gm)].map(m => m[1])
  : [];
const sensitive = envNames.filter(n =>
  /SECRET|TOKEN|PASSWORD|PASS|KEY|DATABASE|DIRECT|REDIS|UPSTASH|ROBOKASSA|STEAM|DISCORD|TELEGRAM|SMTP|RCON|CRON|WORKER|DIAG/i.test(n)
);
const deferredRobokassa = sensitive.filter(n => /ROBOKASSA/i.test(n));
const requiredNow = sensitive.filter(n => !/ROBOKASSA/i.test(n));
let vi = ex(".vercelignore") ? nobom(rd(".vercelignore")) : "";
const need = [
  ".gameport-backups/",
  ".archive/",
  "logs/",
  ".env.local",
  ".env.production.local",
  "*.bak",
  "*.disabled",
  "typecheck-errors.log"
];
let viChanged = false;
for (const n of need) {
  const lines = vi.split(/\r?\n/).map(x => x.trim());
  if (!lines.includes(n)) {
    vi = vi.trimEnd() + "\n" + n + "\n";
    viChanged = true;
  }
}
if (viChanged) wr(".vercelignore", vi);
let vj = {};
if (ex("vercel.json")) {
  try {
    vj = JSON.parse(nobom(rd("vercel.json")));
  } catch (e) {
    out.push("vercel_json_invalid=" + e.message);
  }
} else {
  out.push("vercel_json_missing=true");
}
const crons = Array.isArray(vj.crons)
  ? vj.crons.map(c => c.path + " @ " + c.schedule)
  : [];
const doc = [
  "# GAMEPORT Deployment",
  "",
  "Generated: " + new Date().toISOString(),
  "",
  "## Target",
  "",
  "- Platform: Vercel",
  "- Region: " + ((vj.regions && vj.regions.join(", ")) || "default"),
  "- Build command: " + (vj.buildCommand || "next build"),
  "- Install command: " + (vj.installCommand || "auto"),
  "",
  "## Crons",
  "",
  ...(crons.length ? crons.map(c => "- " + c) : ["- none"]),
  "",
  "## Environment variables",
  "",
  "Set these in Vercel Project Settings -> Environment Variables.",
  "Do not commit `.env.local` or any secret file.",
  "",
  "### Required now",
  "",
  ...(requiredNow.length ? requiredNow.map(n => "- `" + n + "`") : ["- none detected"]),
  "",
  "### Deferred until VPS/domain/Robokassa contract",
  "",
  ...(deferredRobokassa.length ? deferredRobokassa.map(n => "- `" + n + "`") : ["- none detected"]),
  "",
  "## Pre-deploy checks",
  "",
  "```bash",
  "pnpm typecheck",
  "pnpm test",
  "pnpm build",
  "git status --short",
  "```",
  "",
  "## Smoke endpoints",
  "",
  "- `/api/health`",
  "- `/api/v1.1/health`",
  "- `/api/v1.1/games`",
  "- `/api/v1.1/server/catalog`",
  "- `/api/v1.1/deploy` must return 403 without `x-cron-secret`",
  "",
  "## Notes",
  "",
  "- Robokassa webhook is intentionally not enabled in this phase.",
  "- API keys use `gp_live_...`.",
  "- Public reads have anonymous 120/min and keyed 1000/min limits.",
  "- `/api/v1.1/deploy` is gated by `CRON_SECRET`.",
  "- Root `lib/` and `components/` are untracked; runtime architecture is `src/` + `packages/`.",
  ""
].join("\n");
wr("docs/DEPLOYMENT.md", doc);
out.push("deployment_doc=docs/DEPLOYMENT.md");
out.push("tracked_secret_candidates=" + trackedSecrets.length);
out.push("env_names_total=" + envNames.length);
out.push("required_env=" + requiredNow.length);
out.push("deferred_robokassa_env=" + deferredRobokassa.length);
out.push("vercelignore_updated=" + viChanged);
out.push("crons=" + crons.length);
console.log(out.join("\n"));