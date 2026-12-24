rotocol: "https", hostname: "**.steamstatic.com" },
      { protocol: "https", hostname: "**.steamusercontent.com" },
    ],
  },
};

export default nextConfig;


--- FILE: package.json ---
{
  "name": "@gameport/web",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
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
  },
  "dependencies": {
    "@neondatabase/serverless": "^1.2.2",
    "@radix-ui/react-dialog": "^1.3.1",
    "@radix-ui/react-dropdown-menu": "^2.2.1",
    "@radix-ui/react-separator": "^1.2.0",
    "@radix-ui/react-slot": "^1.5.0",
    "@tanstack/react-query": "^5.108.4",
    "@tanstack/react-table": "^8.21.3",
    "@upstash/ratelimit": "^2.0.5",
    "@upstash/redis": "^1.34.3",
    "@vercel/blob": "^3.0.1",
    "bullmq": "^5.0.0",
    "class-variance-authority": "^0.7.1",
    "clsx": "^2.1.1",
    "cmdk": "^1.1.1",
    "date-fns": "^4.4.0",
    "dotenv": "^18.0.10",
    "drizzle-orm": "^0.45.4",
    "framer-motion": "^15.0.2",
    "gamedig": "^5.3.3",
    "iconv-lite": "^0.7.3",
    "ioredis": "^5.4.0",
    "ipaddr.js": "^2.2.0",
    "jose": "^6.0.10",
    "lucide-react": "^1.86.0",
    "next": "16.4.6",
    "next-auth": "^4.24.15",
    "nodemailer": "^10.6.6",
    "p-limit": "^6.2.0",
    "pg": "^8.23.1",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "recharts": "^3.11.3",
    "sanitize-html": "^2.18.2",
    "tailwind-merge": "^3.7.3",
    "zod": "^4.6.7"
  },
  "devDependencies": {
    "@eslint/eslintrc": "^3.2.0",
    "@eslint/js": "^10.0.1",
    "@playwright/test": "^1.66.0",
    "@types/node": "^22.20.7",
    "@types/nodemailer": "^8.0.2",
    "@types/pg": "^8.23.1",
    "@types/react": "^19.0.1",
    "@types/react-dom": "^19.0.2",
    "@types/sanitize-html": "^2.16.2",
    "autoprefixer": "^10.7.1",
    "drizzle-kit": "^0.31.11",
    "eslint": "^9.17.0",
    "eslint-config-next": "16.4.6",
    "eslint-plugin-react-hooks": "^7.1.1",
    "eslint-plugin-react-refresh": "^0.5.8",
    "globals": "^17.15.1",
    "postcss": "^8.5.34",
    "tailwindcss": "^3.4.19",
    "tailwindcss-animate": "^1.0.7",
    "tsx": "^4.23.15",
    "typescript": "^5.7.2",
    "typescript-eslint": "^8.77.0",
    "vitest": "^5.1.2"
  },
  "engines": {
    "node": ">=20.9.0"
  },
  "packageManager": "pnpm@10.12.4",
  "pnpm": {
    "onlyBuiltDependencies": [
      "esbuild"
    ],
    "overrides": {
      "next-auth": "^4.24.15",
      "esbuild": ">=0.25.0",
      "fast-xml-parser": ">=5.12.1",
      "semver": "^7.8.6",
      "cron-parser": "^5.10.1"
    }
  }
}


--- FILE: pnpm-workspace.yaml ---
packages:
  - 'packages/*'


--- FILE: src/lib/admin.ts ---
import { eq, or } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { users } from "../../packages/db/src/schema";
const BOOTSTRAP_ADMINS = ["76561199160535017"];
export async function resolveAdmin(user: { id: string; steamId?: string | null }): Promise<boolean> {
  const envAdmin = process.env.ADMIN_STEAM_ID ?? "";
  const steam = user.steamId ?? "";
  const isBootstrap = (s: string) => !!s && (BOOTSTRAP_ADMINS.includes(s) || (!!envAdmin && s === envAdmin));
  if (isBootstrap(steam)) return true;
  const cond = steam ? or(eq(users.id, user.id), eq(users.steamId, steam)) : eq(users.id, user.id);
  const [row] = await db.select({ role: users.role, steamId: users.steamId }).from(users).where(cond).limit(1);
  if (!row) return false;
  return row.role === "admin" || isBootstrap(row.steamId ?? "");
}

--- FILE: src/lib/api-guard.ts ---
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { authenticateApiKey } from "@/lib/apikeys";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
export type PublicGuardOk = {
  ok: true;
  authenticated: boolean;
  serverId: string | null;
};
export type PublicGuardFail = {
  ok: false;
  response: NextResponse;
};
export type PublicGuardResult = PublicGuardOk | PublicGuardFail;
export async function guardPublicRead(
  route: string,
  options?: { anon?: number; auth?: number; windowMs?: number }
): Promise<PublicGuardResult> {
  const h = await headers();
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    (h.get("x-real-ip") ?? "unknown");
  const authHeader = h.get("authorization");
  const apiKeyHeader = h.get("x-api-key");
  let key: { serverId: string; userId: string; prefix: string } | null = null;
  if (authHeader || apiKeyHeader) {
    key = await authenticateApiKey(authHeader, apiKeyHeader);
    if (!key) {
      return {
        ok: false,
        response: NextResponse.json({ error: "INVALID_API_KEY" }, { status: 401 }),
      };
    }
  }
  const windowMs = options?.windowMs ?? 60000;
  const limit = key ? (options?.auth ?? 1000) : (options?.anon ?? 120);
  const bucket = key ? "key:" + key.serverId : "ip:" + sha256(ip);
  if (!(await rateLimit("api:" + route + ":" + bucket, limit, windowMs))) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "RATE_LIMITED", retryAfterMs: windowMs, limit },
        { status: 429 }
      ),
    };
  }
  return {
    ok: true,
    authenticated: !!key,
    serverId: key ? key.serverId : null,
  };
}


--- FILE: src/lib/payments/index.ts ---
import type { PaymentProvider } from "./types";
import { robokassa } from "./robokassa";
export type { PaymentProvider, CreatePaymentArgs, CreatePaymentResult } from "./types";
const providers: Record<string, PaymentProvider> = { robokassa };
export function getProvider(name: string = process.env.PAYMENT_PROVIDER ?? "robokassa"): PaymentProvider {
  const p = providers[name];
  if (!p) throw new Error(`Unknown payment provider: ${name}`);
  return p;
}

--- FILE: src/lib/payments/types.ts ---
export type CartItem = { productId: string; quantity: number; price: number; name: string };
export type CreatePaymentArgs = { serverId: string | null; userId: string; items: CartItem[]; returnUrl: string; failUrl: string };
export type CreatePaymentResult = { paymentId: string; externalId: string; paymentUrl: string; amount: number; currency: string };
export type WebhookResult = { ok: boolean; paymentId?: string; error?: string };
export interface PaymentProvider {
  name: string;
  createPayment(args: CreatePaymentArgs): Promise<CreatePaymentResult>;
  verifyWebhook(rawBody: string, headers: Record<string, string | null>): Promise<WebhookResult>;
}

--- FILE: src/lib/steam-refresh.ts ---
﻿import { z } from "zod";
import { eq, inArray } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { games, servers, serverStatusSnapshots } from "../../packages/db/src/schema";
const Listed = z.object({
  addr: z.string(), gameport: z.number(), name: z.string(), appid: z.number(),
  players: z.number(), max_players: z.number(), map: z.string().optional(), gametype: z.string().optional(),
});
const ListResp = z.object({ response: z.object({ servers: z.array(Listed).optional() }).optional() });
const CATALOG: Record<string, number> = {
  rust: 252490, dayz: 221100, cs2: 730, "7dtd": 251570, ark: 346110, "project-zomboid": 108600,
};
export async function refreshFromSteam(limitPerGame = 20): Promise<{ games: number; servers: number }> {
  const key = process.env.AUTH_STEAM_API_KEY;
  if (!key) throw new Error("Интеграция временно недоступна. Попробуй позже.");
  const gameRows = await db.select().from(games);
  let total = 0; let touched = 0;
  const fetched = await Promise.all(gameRows.map(async (g) => {
    const appId = g.steamAppId ?? CATALOG[g.slug];
    if (!appId) return null;
    const u = new URL("https://api.steampowered.[REDACTED_TOKEN]/");
    u.searchParams.set("key", key);
    u.searchParams.set("filter", "\\appid\\" + appId);
    u.searchParams.set("limit", "5000");
    const res = await fetch(u, { signal: AbortSignal.timeout(20000), cache: "no-store" });
    if (!res.ok) return null;
    const list = ListResp.parse(await res.json()).response?.servers ?? [];
    const byAddr = new Map(list.map((s) => [s.addr + ":" + s.gameport, s]));
    const top = [...byAddr.values()].filter((s) => s.players > 0 && s.name.trim()).sort((a, b) => b.players - a.players).slice(0, limitPerGame);
    return top.length ? { gameId: g.id, top } : null;
  }));
  for (const f of fetched) {
    if (!f) continue;
    touched++;
    const values = f.top.map((s) => {
      const host = s.addr.slice(0, s.addr.lastIndexOf(":"));
      const tags = (s.gametype ?? "").split(",").map((t) => t.trim()).filter((t) => t && t.length < 24).slice(0, 6);
      return {
        gameId: f.gameId, name: s.name.trim().slice(0, 120), address: host, port: s.gameport,
        map: s.map ?? null, gameMode: tags[0] ?? null, tags,
        currentPlayers: s.players, maxPlayers: s.max_players, status: "online" as "online" | "offline" | "maintenance", updatedAt: new Date(),
      };
    });
    await db.insert(servers).values(values).onConflictDoNothing({ target: [servers.address, servers.port] });
    const hosts = values.map((v) => v.address);
    const existing = await db.select({ id: servers.id, address: servers.address }).from(servers).where(inArray(servers.address, hosts));
    const byHost = new Map(existing.map((e) => [e.address, e.id]));
    const snaps: Array<{ serverId: string; players: number; status: "online" }> = [];
    for (const v of values) {
      const id = byHost.get(v.address);
      if (!id) continue;
      await db.update(servers).set({ name: v.name, currentPlayers: v.currentPlayers, maxPlayers: v.maxPlayers, map: v.map, gameMode: v.gameMode, tags: v.tags, status: "online", updatedAt: new Date() }).where(eq(servers.id, id));
      snaps.push({ serverId: id, players: v.currentPlayers, status: "online" });
    }
    if (snaps.length) await db.insert(serverStatusSnapshots).values(snaps);
    total += values.length;
  }
  return { games: touched, servers: total };
}

--- FILE: tailwind.config.ts ---
import type { Config } from "tailwindcss";
export default {
  darkMode: ["class"],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "2rem", screens: { "2xl": "1400px" } },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" },
        secondary: { DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },
        brand: {
          ink: "#0A0A0B", coal: "#121214", panel: "#17171A", raised: "#1F1F23", sunken: "#0F1113",
          ember: "#FF6A00", emberHi: "#FF8A3D", emberDeep: "#B34A00", amber: "#FFB020",
          paper: "#F5F6F7", soft: "#C7CDD6", steel: "#9AA3AF", dim: "#6B7268", danger: "#FF4D4D",
        },
        survival: { slate: "#0A0A0B", emerald: "#FF6A00", amber: "#FFB020", pine: "#17171A", moss: "#1F1F23" },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "ui-sans-serif", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: { lg: "var(--radius)", md: "calc(var(--radius) - 2px)", sm: "calc(var(--radius) - 4px)" },
      keyframes: {
        "pulse-glow": { "0%, 100%": { opacity: "1" }, "50%": { opacity: "0.6" } },
        "slide-up": { from: { transform: "translateY(20px)", opacity: "0" }, to: { transform: "translateY(0)", opacity: "1" } },
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "count-in": { from: { transform: "translateY(6px)", opacity: "0" }, to: { transform: "translateY(0)", opacity: "1" } },
      },
      animation: {
        "pulse-glow": "pulse-glow 2s ease-in-out infinite",
        "slide-up": "slide-up 0.6s ease-out",
        "fade-in": "fade-in 0.4s ease-out",
        "count-in": "count-in 0.35s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;


--- FILE: tsconfig.json ---
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": [
      "dom",
      "dom.iterable",
      "esnext"
    ],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "plugins": [
      {
        "name": "next"
      }
    ],
    "paths": {
      "@/*": [
        "./src/*"
      ]
    }
  },
  "include": [
    "next-env.d.ts",
    "**/*.ts",
    "**/*.tsx",
    ".next/types/**/*.ts",
    "packages/**/*.ts",
    ".next/dev/types/**/*.ts"
  ],
  "exclude": [
    "**/node_modules",
    ".next",
    "out",
    "logs",
    ".archive",
    ".gameport-backups",
    "coverage",
    "dist",
    "build",
    "playwright-report",
    "test-results",
    "**/*.bak"
  ]
}


--- FILE: vercel.json ---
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
    },
    {
      "path": "/api/cron/retry-delivery",
      "schedule": "30 3 * * *"
    }
  ],
  "functions": {
    "app/api/**/*.ts": {
      "memory": 1024,
      "maxDuration": 30
    }
  }
}

