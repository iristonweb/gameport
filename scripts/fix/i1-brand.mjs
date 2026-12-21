import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i1-brand");
fs.mkdirSync(BK, { recursive: true });
const nobom = s => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
const P = p => path.join(R, p);
const rd = p => fs.readFileSync(P(p), "utf8");
const wr = (p, s) => fs.writeFileSync(P(p), s, "utf8");
function bk(p){ if(!fs.existsSync(P(p)))return; const d=path.join(BK,p.replace(/[\\/:*?"<>|[\]]/g,"_")); fs.mkdirSync(path.dirname(d),{recursive:true}); fs.copyFileSync(P(p),d); }
const out=[], warn=[];
const PLAN = {
 "src/components/admin/AdminServersClient.tsx": [
  ["bg-[#FF6A00] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#059669]","bg-[#FF6A00] px-5 py-2.5 text-sm font-bold text-black hover:bg-[#FF8A3D]"],
  ["#F59E0B","#FFB020"]],
 "src/components/admin/ServerFormModal.tsx": [
  ["bg-[#FF6A00] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#059669]","bg-[#FF6A00] px-5 py-2.5 text-sm font-bold text-black hover:bg-[#FF8A3D]"]],
 "app/servers/[id]/page.tsx": [
  ["bg-[#F59E0B] px-4 py-2 text-sm font-bold text-[#0D1110] transition hover:bg-[#d8ff5e]","bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black transition hover:bg-[#FF8A3D]"],
  ["bg-[#16241C]","#1A1208"],
  ["from-[#FF6A00] to-[#F59E0B]","from-[#FF6A00] to-[#FF8A3D]"],
  ["#F59E0B","#FFB020"]],
 "src/components/docs/LegalPage.tsx": [
  ["hover:text-[#0D1110]","hover:text-[#FF6A00]"],
  ["text-[#2A312B]","text-[#C7CDD6]"],
  ["text-[#B45309]","text-[#FFB020]"],
  ["text-[#F59E0B]","text-[#FFB020]"]],
 "app/docs/plugins/page.tsx": [
  ["hover:text-[#0D1110]","hover:text-[#FF6A00]"],
  ["text-[#B45309]","text-[#FFB020]"],
  ["text-[#F59E0B]","text-[#FFB020]"]],
 "src/components/dashboard/TicketForm.tsx": [
  ["focus:border-[#0D1110]","focus:border-[#FF6A00]"],
  ["bg-[#0D1110] px-5 py-2.5 text-sm font-bold text-[white] hover:bg-[#17171A]","bg-[#FF6A00] px-5 py-2.5 text-sm font-bold text-black hover:bg-[#FF8A3D]"],
  ["text-sm font-semibold text-[#0D1110]","text-sm font-semibold text-[#FF8A3D]"],
  ["text-[#B45309]","text-[#FFB020]"]],
 "src/components/docs/TryIt.tsx": [
  ["focus:border-[#0D1110]","focus:border-[#FF6A00]"],
  ["bg-[#0D1110] px-5 py-2 text-sm font-bold text-[white]","bg-[#FF6A00] px-5 py-2 text-sm font-bold text-black hover:bg-[#FF8A3D]"],
  ["text-[#F59E0B]","text-[#FFB020]"]],
 "app/docs/widgets/page.tsx": [
  ["focus:border-[#0D1110]","focus:border-[#FF6A00]"],
  ["bg-[#0D1110] px-3 py-1 text-xs font-bold text-[white]","bg-[#FF6A00] px-3 py-1 text-xs font-bold text-black hover:bg-[#FF8A3D]"]],
 "src/components/tools/NickGenerator.tsx": [
  ["bg-[#0D1110] px-4 py-2.5 text-sm font-bold text-[white] hover:bg-[#17171A]","bg-[#FF6A00] px-4 py-2.5 text-sm font-bold text-black hover:bg-[#FF8A3D]"],
  ["hover:border-[#0D1110]","hover:border-[#FF6A00]"],
  ["text-[#0D1110]","text-[#FF8A3D]"],
  ['import { useState } from "react";','import { useEffect, useState } from "react";'],
  ["const [nicks, setNicks] = useState<string[]>(() => gen());","const [nicks, setNicks] = useState<string[]>([]);\n  const [clan, setClan] = useState(\"\");\n  useEffect(() => { setNicks(gen()); setClan(pick(CLANS)); }, []);"],
  ["{pick(CLANS)}","{clan}"]],
 "src/components/tools/RaidCalculator.tsx": [
  ["focus:border-[#0D1110]","focus:border-[#FF6A00]"],
  ["text-[#F59E0B]","text-[#FFB020]"]],
 "src/components/tools/NutritionCalculator.tsx": [
  ["bg-[#38BDF8]","bg-[#FFB020]"],
  ["bg-[#F59E0B]","bg-[#FFB020]"]],
 "src/components/servers/ServerActions.tsx": [
  ["bg-[#0D1110] px-5 py-3 text-sm font-bold text-[white] hover:bg-[#17171A]","bg-[#FF6A00] px-5 py-3 text-sm font-bold text-black hover:bg-[#FF8A3D]"],
  ["text-[#0D1110]","text-[#FF8A3D]"]],
 "src/components/wipes/WipeList.tsx": [
  ["border-[#0D1110] bg-[#0D1110] text-[white]","border-[#FF6A00] bg-[#FF6A00]/15 text-[#FF8A3D]"],
  ["hover:text-[#0D1110]/70","hover:text-[#FF6A00]"],
  ["border-[#F59E0B] bg-[#F59E0B] text-[#0D1110]","border-[#FF6A00] bg-[#FF6A00] text-black"],
  ["text-[#B45309]","text-[#FFB020]"],
  ["text-[#0D1110]","text-white"]],
 "src/components/analytics/AnalyticsCharts.tsx": [["#4CC3FF","#C7CDD6"]],
 "src/components/dashboard/Avatar.tsx": [["bg-[#16241C]","bg-[#1A1208]"],["#F59E0B","#FFB020"]],
 "app/dashboard/projects/page.tsx": [["bg-[#16241C]","bg-[#1A1208]"],["#F59E0B","#FFB020"]],
 "src/components/servers/ServersClient.tsx": [["from-[#FF6A00] to-[#F59E0B]","from-[#FF6A00] to-[#FF8A3D]"],["#F59E0B","#FFB020"]],
 "app/api/v1.1/server/badge/route.ts": [["#C9F24D","#FF6A00"],["#0E2A1F","#0A0A0B"],["#F2F1EA","#F5F6F7"]],
 "app/not-found.tsx": [
  ["bg-[#0D1110] px-6 py-3 text-sm font-bold text-[white] hover:bg-[#17171A]","bg-[#FF6A00] px-6 py-3 text-sm font-bold text-black hover:bg-[#FF8A3D]"],
  ["text-[#0D1110]","text-[#FF6A00]"],
  ["#F59E0B","#FFB020"]],
 "app/manifest.ts": [['theme_color: "#FF6A00"','theme_color: "#0A0A0B"']],
 "app/api/admin/subscriptions/route.ts": [["userId: z.string().uuid(),","userId: z.string().min(3).max(64),"]],
};
for (const [file, pairs] of Object.entries(PLAN)) {
  if (!fs.existsSync(P(file))) { warn.push("missing " + file); continue; }
  bk(file);
  let s = nobom(rd(file)), n = 0;
  for (const [a, b] of pairs) {
    if (!s.includes(a)) { warn.push(file + " :: not found :: " + a.slice(0, 60)); continue; }
    n += s.split(a).length - 1;
    s = s.split(a).join(b);
  }
  if (file === "app/not-found.tsx") {
    s = s.replace(/\s*<p className="label mt-16[^>]*>arn1::midm1-\{Date\.now\(\)\.toString\(16\)\}<\/p>/g, "");
  }
  wr(file, s);
  out.push(file + "  (" + n + ")");
}
const SETTINGS = `import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const u = await getSessionUser();
  if (!u || !(await resolveAdmin(u))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const has = (k: string) => !!process.env[k];
  return NextResponse.json({ env: {
    robokassa: has("ROBOKASSA_LOGIN") && has("ROBOKASSA_PASSWORD_1") && has("ROBOKASSA_PASSWORD_2"),
    robokassaTest: process.env.ROBOKASSA_TEST === "1",
    cron: has("CRON_SECRET"),
    telegram: has("TELEGRAM_BOT_TOKEN") && has("TELEGRAM_CHAT_ID"),
    discord: has("DISCORD_WEBHOOK_URL"),
    smtp: has("SMTP_HOST") && has("SMTP_USER") && has("SMTP_PASS"),
    steam: has("AUTH_STEAM_API_KEY"),
    upstash: has("UPSTASH_REDIS_REST_URL") && has("UPSTASH_REDIS_REST_TOKEN"),
    rcon: has("RCON_ENCRYPTION_KEY"),
  } });
}
`;
bk("app/api/admin/settings/route.ts"); wr("app/api/admin/settings/route.ts", SETTINGS);
out.push("admin/settings: env names restored");
const ts = JSON.parse(nobom(rd("tsconfig.json")));
ts.exclude = ["**/node_modules", ".next", "out", "logs", ".archive", ".gameport-backups", "coverage", "dist", "build", "playwright-report", "test-results", "**/*.bak"];
bk("tsconfig.json"); wr("tsconfig.json", JSON.stringify(ts, null, 2) + "\n");
out.push("tsconfig exclude: nested node_modules + logs excluded");
bk(".vercelignore");
let vi = nobom(rd(".vercelignore"));
for (const l of [".gameport-backups", "logs", "docs", "scripts", "tests", "e2e"]) {
  if (!vi.split(/\r?\n/).includes(l)) vi = vi.replace(/\s*$/, "") + "\n" + l;
}
wr(".vercelignore", vi.replace(/\s*$/, "") + "\n");
out.push(".vercelignore: backups/logs/docs excluded from upload");
function used(needle) {
  const roots = ["app", "src", "components", "lib", "packages", "workers", "tests", "e2e"];
  const hit = [];
  const walk = d => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== "node_modules") walk(f); }
      else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(e.name) && fs.readFileSync(f, "utf8").includes(needle)) hit.push(f);
    }
  };
  roots.forEach(r => walk(path.join(R, r)));
  return hit;
}
const DEAD = [
 ["src/app/favicon.ico/route.ts", "favicon.ico/route"],
 ["src/components/layout/Header.tsx", "layout/Header"],
 ["src/components/cmdk/CommandMenu.tsx", "cmdk/CommandMenu"],
 ["src/components/blog/Markdown.tsx", "blog/Markdown"],
 ["src/components/promocodes/PromoCard.tsx", "promocodes/PromoCard"],
];
for (const [file, needle] of DEAD) {
  if (!fs.existsSync(P(file))) continue;
  const refs = used(needle).filter(f => path.relative(R, f).replace(/\\/g, "/") !== file);
  if (refs.length) { warn.push("kept (still imported): " + file); continue; }
  bk(file); fs.unlinkSync(P(file)); out.push("deleted dead: " + file);
}
console.log("\n=== APPLIED ===");
out.forEach(x => console.log("  OK  " + x));
if (warn.length) { console.log("\n=== WARNINGS ==="); warn.forEach(x => console.log("  !!  " + x)); }
console.log("");