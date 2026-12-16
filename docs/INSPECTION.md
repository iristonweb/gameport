# GAMEPORT Exact Inspection

Generated: 2026-12-16T14:34:34.868Z

## proxy.ts

```ts
import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, SESSION_COOKIE } from "@/lib/auth/session";
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/api/v1.1/me/avatar" || pathname.startsWith("/api/v1.1/me/avatar/")) {
    return NextResponse.json(
      { error: "AVATAR_UPLOAD_DISABLED", message: "GAMEPORT использует Steam-аватар. Загрузка своего аватара отключена." },
      { status: 410, headers: { "cache-control": "no-store", "x-gameport-avatar-disabled": "1" } }
    );
  }
  if (pathname.startsWith("/dashboard")) {
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    const user = token ? await verifySessionToken(token) : null;
    if (!user) {
      const login = new URL("/login", req.url);
      login.searchParams.set("next", pathname);
      return NextResponse.redirect(login);
    }
  }
  return NextResponse.next();
}
export const config = {
  matcher: ["/dashboard/:path*", "/api/v1.1/me/avatar", "/api/v1.1/me/avatar/:path*"],
};
```

## middleware.ts

File missing.

## app/blog/[slug]/page.tsx around dangerouslySetInnerHTML

```ts
--- app/blog/[slug]/page.tsx:1 ---
import { SanitizedHtml } from '../../../components/gameport/SanitizedHtml';
﻿import sanitizeHtml from "sanitize-html";
import { db } from "../../../packages/db/src/client";
import { blogPosts } from "../../../packages/db/src/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";

--- app/blog/[slug]/page.tsx:19 ---
  return (
    <div className="mx-auto max-w-[800px] px-6 py-12">
      <Link href="/blog" className="label mb-6 inline-flex items-center gap-2 hover:text-[#FF6A00]"><ArrowLeft className="h-4 w-4" />Назад к блогу</Link>
      <FadeIn><p className="label text-[#FF6A00]">{post.category}</p><h1 className="font-display mt-2 text-4xl font-black text-white md:text-5xl">{post.title}</h1><p className="label mt-4">{new Date(post.publishedAt!).toLocaleDateString("ru-RU", { year: "numeric", month: "long", day: "numeric" })}</p></FadeIn>
      {post.coverImage && <FadeIn delay={0.1}><div className="mt-8 aspect-[16/9] overflow-hidden rounded-lg bg-cover bg-center" style={{ backgroundImage: `url(${post.coverImage})` }} /></FadeIn>}
      <FadeIn delay={0.2}><SanitizedHtml html={sanitizeHtml(String(post.content ?? ""), { allowedTags: ["p","h2","h3","h4","ul","ol","li","strong","em","a","blockquote","pre","code","img","br"], allowedAttributes: { a: ["href"], img: ["src","alt"] }, allowedSchemes: ["https","http"] })} className="prose prose-invert prose-lg mt-8 max-w-none text-[#C7CDD6] [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-white [&_h3]:font-display [&_h3]:text-xl [&_h3]:font-bold [&_h3]:text-white [&_a]:text-[#FF6A00] [&_a]:underline hover:[&_a]:text-[#FF8A3D]" /></FadeIn>
    </div>
  );
}

```

## scripts/mass-max.ts full

```ts
﻿import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import { sql } from "drizzle-orm";
import { db } from "../packages/db/src/client";
import { games, servers, serverStatusSnapshots } from "../packages/db/src/schema";
type Genre = "survival" | "fps" | "mmo" | "sandbox" | "strategy" | "rpg";
type GameDef = [string, string, number, Genre, boolean];
const G: GameDef[] = [
  ["rust","Rust",252490,"survival",true],
  ["dayz","DayZ",221100,"survival",true],
  ["cs2","Counter-Strike 2",730,"fps",true],
  ["7dtd","7 Days to Die",251570,"survival",true],
  ["ark","ARK",346110,"survival",true],
  ["project-zomboid","Project Zomboid",108600,"survival",true],
  ["gmod","Garrys Mod",4000,"survival",true],
  ["unturned","Unturned",304930,"survival",true],
  ["valheim","Valheim",892970,"survival",false],
  ["conan","Conan Exiles",440900,"survival",false],
  ["scum","SCUM",513710,"survival",false],
  ["vrising","V Rising",1604030,"survival",false],
  ["enshrouded","Enshrouded",1203620,"survival",false],
  ["palworld","Palworld",1623730,"survival",false],
  ["theforest","The Forest",242760,"survival",false],
  ["sons","Sons of the Forest",1326470,"survival",false],
  ["grounded","Grounded",962130,"survival",false],
  ["raft","Raft",648800,"survival",false],
  ["subnautica","Subnautica",264710,"survival",false],
  ["barotrauma","Barotrauma",602960,"survival",false],
  ["spaceengineers","Space Engineers",244850,"survival",false],
  ["kf2","Killing Floor 2",232090,"fps",false],
  ["insurgency","Insurgency",222880,"fps",false],
  ["rs2","Rising Storm 2",418460,"fps",false],
  ["ro2","Red Orchestra 2",35450,"fps",false],
  ["postscriptum","Post Scriptum",736220,"fps",false],
  ["blackmesa","Black Mesa",362890,"fps",false],
  ["zps","Zombie Panic",22200,"fps",false],
  ["nmrih","No More Room in Hell",224260,"fps",false],
  ["svencoop","Sven Co-op",225840,"fps",false],
  ["ns2","Natural Selection 2",4920,"fps",false],
  ["dst","Dont Starve Together",322330,"survival",false],
  ["starbound","Starbound",211820,"survival",false],
  ["ror2","Risk of Rain 2",632360,"fps",false],
  ["drg","Deep Rock Galactic",548430,"fps",false],
  ["mordhau","Mordhau",629760,"fps",false],
  ["chivalry2","Chivalry 2",1824220,"fps",false],
  ["hll","Hell Let Loose",686810,"fps",false],
  ["arma3","Arma 3",107410,"fps",false],
  ["tf2","Team Fortress 2",440,"fps",false],
  ["l4d2","Left 4 Dead 2",550,"fps",false],
  ["css","Counter-Strike Source",240,"fps",false],
  ["cs16","Counter-Strike 1.6",10,"fps",false],
  ["squad","Squad",393380,"fps",false],
  ["pubg","PUBG",578080,"fps",false],
  ["apex","Apex Legends",1172470,"fps",false],
  ["warframe","Warframe",230410,"fps",false],
  ["warthunder","War Thunder",236390,"fps",false],
  ["crossout","Crossout",386180,"fps",false],
  ["enlisted","Enlisted",1167630,"fps",false],
  ["terraria","Terraria",105600,"survival",false],
  ["factorio","Factorio",427520,"survival",false],
  ["satisfactory","Satisfactory",526870,"survival",false]
];
function unpack(res: unknown): any[] {
  if (Array.isArray(res)) return res;
  const r = res as { rows?: any[] };
  return r?.rows ?? [];
}
function normalizeHost(addr: string): string | null {
  const raw = String(addr || "").trim();
  if (!raw) return null;
  // IPv6 в Steam-формате обычно [::1]:port
  if (raw.startsWith("[")) {
    const end = raw.indexOf("]");
    if (end > 1) return raw.slice(1, end).trim() || null;
    return raw.replace(/^\[|\]$/g, "").trim() || null;
  }
  const idx = raw.lastIndexOf(":");
  if (idx > 0) return raw.slice(0, idx).trim() || null;
  return raw;
}
async function main() {
  // 1) Апсерт игр и обложек
  for (const [slug, name, appId, genre, feat] of G) {
    const cover = "https://cdn.cloudflare.steamstatic.com/steam/apps/" + appId + "/header.jpg";
    try {
      await db
        .insert(games)
        .values({
          slug,
          name,
          genre,
          steamAppId: appId,
          isFeatured: feat,
          coverImage: cover,
          tags: [],
          description: name,
        })
        .onConflictDoUpdate({
          target: games.slug,
          set: {
            steamAppId: appId,
            isFeatured: feat,
            coverImage: cover,
          },
        });
    } catch (e: any) {
      console.log("GAME_UPSERT_ERR " + slug + " " + String(e?.message ?? e));
    }
  }
  const key = process.env.AUTH_STEAM_API_KEY;
  if (!key) {
    console.log("NO_KEY");
    process.exit(1);
  }
  const allGames = await db.select().from(games);
  const limit = Number(process.env.MASS_MAX_LIMIT ?? "2000");
  let total = 0;
  for (const g of allGames) {
    const appId = g.steamAppId;
    if (!appId) continue;
    const u = new URL("https://api.steampowered.com/IGameServersService/GetServerList/v1/");
    u.searchParams.set("key", key);
    u.searchParams.set("filter", "\\appid\\" + String(appId));
    u.searchParams.set("limit", String(limit));
    let list: any[] = [];
    try {
      const res = await fetch(u, { signal: AbortSignal.timeout(25000) });
      if (!res.ok) {
        console.log("STEAM_HTTP " + g.slug + " " + res.status);
        continue;
      }
      const j = await res.json();
      list = j?.response?.servers ?? [];
    } catch (e: any) {
      console.log("STEAM_ERR " + g.slug + " " + String(e?.message ?? e));
      continue;
    }
    // Жёсткий дедуп по финальному address:port
    const dedup = new Map<string, { host: string; port: number; s: any }>();
    for (const s of list) {
      if (!s || !s.addr || s.gameport == null) continue;
      const host = normalizeHost(String(s.addr));
      const port = Number(s.gameport);
      if (!host || !Number.isFinite(port) || port <= 0) continue;
      dedup.set(host + ":" + port, { host, port, s });
    }
    const vals = [...dedup.values()].map(({ host, port, s }) => ({
      gameId: g.id,
      name: String(s.name || "server").slice(0, 120),
      address: host,
      port,
      currentPlayers: Number(s.players || 0),
      maxPlayers: Number(s.max_players || 0),
      map: s.map ?? null,
      gameMode: String(s.gametype || "").split(",")[0] || null,
      tags: String(s.gametype || "").split(",").slice(0, 6),
      status: "online" as const,
      updatedAt: new Date(),
    }));
    // Второй проход дедупа - страховка от странных источников
    const finalMap = new Map<string, (typeof vals)[number]>();
    for (const v of vals) finalMap.set(v.address + ":" + v.port, v);
    const finalVals = [...finalMap.values()];
    // НЕПЕРЕКРЫВАЮЩИЕСЯ чанки: раньше было i += 200, slice(i, i + 1000)
    for (let i = 0; i < finalVals.length; i += 200) {
      const chunk = finalVals.slice(i, i + 200);
      try {
        const returned = await db
          .insert(servers)
          .values(chunk)
          .onConflictDoUpdate({
            target: [servers.address, servers.port],
            set: {
              currentPlayers: sql`excluded.current_players`,
              maxPlayers: sql`excluded.max_players`,
              map: sql`excluded.map`,
              gameMode: sql`excluded.game_mode`,
              status: "online",
              updatedAt: new Date(),
            },
          })
          .returning({
            id: servers.id,
            address: servers.address,
            port: servers.port,
          });
        const rrows = unpack(returned);
        const playersByKey = new Map(chunk.map((v) => [v.address + ":" + v.port, v.currentPlayers]));
        const snaps = rrows
          .map((r: any) => ({
            serverId: String(r.id),
            players: Number(playersByKey.get(String(r.address) + ":" + String(r.port)) ?? 0),
            status: "online" as const,
          }))
          .filter((x) => x.serverId);
        for (let j = 0; j < snaps.length; j += 500) {
          await db.insert(serverStatusSnapshots).values(snaps.slice(j, j + 500));
        }
        total += chunk.length;
      } catch (e: any) {
        console.log("UPSERT_ERR " + g.slug + " chunk=" + i + " " + String(e?.message ?? e));
      }
    }
    console.log("GAME " + g.slug + " servers=" + finalVals.length);
  }
  console.log("TOTAL_SERVERS_UPSERTED=" + total);
  process.exit(0);
}
main();
```

## app/api/v1.1/server/catalog/route.ts full

```ts
﻿import { NextResponse } from "next/server";
import { loadCatalog } from "@/lib/catalog";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const { rows, tier, error } = await loadCatalog(500);
  return NextResponse.json({ servers: rows, tier, error });
}
```

## ESLint config files found
eslint.config.mjs

## eslint.config.mjs

```ts
import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";
const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });
export default [
  { ignores: [".archive/**", "node_modules/**", ".next/**", "packages/db/migrations/**"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
];
```

## next.config.ts

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "cdn.cloudflare.steamstatic.com" },
      { protocol: "https", hostname: "**.steamstatic.com" },
      { protocol: "https", hostname: "**.steamusercontent.com" },
    ],
  },
};

export default nextConfig;

```

## vercel.json

```ts
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "nextjs",
  "buildCommand": "pnpm build",
  "installCommand": "pnpm install --frozen-lockfile",
  "regions": [
    "fra1"
  ],
  "crons": [
    {
      "path": "/api/cron/daily-refresh",
      "schedule": "0 0 * * *"
    }
  ],
  "functions": {
    "app/api/**/*.ts": {
      "memory": 1024,
      "maxDuration": 30
    }
  }
}

```

## package.json relevant scripts
```json
{
  "build": "next build",
  "lint": "eslint .",
  "typecheck": "tsc --noEmit",
  "worker": "tsx packages/worker/src/index.ts",
  "db:migrate": "tsx packages/db/migrate.ts",
  "db:seed": "tsx packages/db/src/seed/index.ts",
  "db:bootstrap": "pnpm db:push && pnpm db:seed",
  "db:push": "drizzle-kit push --config=drizzle.config.ts",
  "db:doctor": "tsx packages/db/doctor.ts",
  "db:import": "tsx packages/db/src/import.ts",
  "db:covers": "tsx packages/db/src/covers.ts",
  "worker:delivery": "tsx workers/delivery.ts",
  "test": "vitest run",
  "test:e2e": "playwright test"
}
```

## package.json relevant dependencies
```json
{
  "next": "16.4.6",
  "next-auth": "4.24.8",
  "@eslint/eslintrc": "^3.2.0",
  "eslint": "^9.17.0",
  "eslint-config-next": "16.4.6",
  "typescript": "^5.7.2"
}
```

