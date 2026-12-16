# GAMEPORT Retry Inspection

Generated: 2026-12-16T14:44:30.119Z

## tsconfig.json

```ts
{
    "compilerOptions":  {
                            "target":  "ES2022",
                            "lib":  [
                                        "dom",
                                        "dom.iterable",
                                        "esnext"
                                    ],
                            "allowJs":  true,
                            "skipLibCheck":  true,
                            "strict":  true,
                            "noEmit":  true,
                            "esModuleInterop":  true,
                            "module":  "esnext",
                            "moduleResolution":  "bundler",
                            "resolveJsonModule":  true,
                            "isolatedModules":  true,
                            "jsx":  "react-jsx",
                            "incremental":  true,
                            "plugins":  [
                                            {
                                                "name":  "next"
                                            }
                                        ],
                            "paths":  {
                                          "@/*":  [
                                                      "./src/*"
                                                  ]
                                      }
                        },
    "include":  [
                    "next-env.d.ts",
                    "**/*.ts",
                    "**/*.tsx",
                    ".next/types/**/*.ts",
                    "packages/**/*.ts",
                    ".next/dev/types/**/*.ts"
                ],
    "exclude":  [
                    "node_modules",
                    ".archive"
                ]
}
```

## package.json

```ts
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
    "@vercel/blob": "^2.9.0",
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
    "next-auth": "4.24.8",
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
    "postcss": "^8.5.34",
    "tailwindcss": "^3.4.19",
    "tailwindcss-animate": "^1.0.7",
    "tsx": "^4.23.15",
    "typescript": "^5.7.2",
    "vitest": "^5.1.2"
  },
  "engines": {
    "node": ">=20.9.0"
  },
  "packageManager": "pnpm@10.12.4",
  "pnpm": {
    "onlyBuiltDependencies": [
      "esbuild"
    ]
  }
}

```

## app/api/v1.1/server/catalog/route.ts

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

## app/blog/[slug]/page.tsx

```ts
import { SanitizedHtml } from '../../../components/gameport/SanitizedHtml';
﻿import sanitizeHtml from "sanitize-html";
import { db } from "../../../packages/db/src/client";
import { blogPosts } from "../../../packages/db/src/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import FadeIn from "@/components/motion/FadeIn";
export default async function BlogPost({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [post] = await db.select().from(blogPosts).where(eq(blogPosts.slug, slug)).limit(1);
  if (!post || !post.published) notFound();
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

## lib/text/normalize.ts

```ts
export {
  normalizeText as normalizeServerName,
  normalizeText,
  normalizeNullable,
  repairMojibake,
  decodeBufferPossibleCp1251,
  sanitizeText,
  hasCyrillic,
  hasMojibakeSigns,
} from './encoding';
```

## lib/text/encoding.ts

```ts
import * as iconv from 'iconv-lite';
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const CYRILLIC = /[\u0400-\u04FF\u0500-\u052F]/;
const MOJIBAKE_SIGNS = /(â€|Ã.|Ð.|Ñ.|ï¿½|╨|╤|╢|▒|█)/;
export function hasCyrillic(value: string): boolean {
  return CYRILLIC.test(value);
}
export function hasMojibakeSigns(value: string): boolean {
  return MOJIBAKE_SIGNS.test(value);
}
export function hasReplacementChar(value: string): boolean {
  return value.includes('\uFFFD');
}
export function sanitizeText(value: string, maxLength = 160): string {
  return value
    .replace(CONTROL_CHARS, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}
export function decodeBufferPossibleCp1251(buf: Buffer): string {
  const utf8 = buf.toString('utf8');
  if (!hasMojibakeSigns(utf8) && !hasReplacementChar(utf8)) {
    return utf8;
  }
  try {
    const cp1251 = iconv.decode(buf, 'win1251');
    if (
      hasCyrillic(cp1251) ||
      (!hasMojibakeSigns(cp1251) && !hasReplacementChar(cp1251))
    ) {
      return cp1251;
    }
  } catch {}
  return utf8;
}
export function repairMojibake(input: string): string {
  // Case 1: UTF-8 bytes were incorrectly read as binary/Latin-1.
  try {
    const binary = Buffer.from(input, 'binary');
    const utf8 = binary.toString('utf8');
    if (
      utf8 !== input &&
      (hasCyrillic(utf8) || (!hasMojibakeSigns(utf8) && !hasReplacementChar(utf8)))
    ) {
      return utf8;
    }
  } catch {}
  // Case 2: CP1251 text was incorrectly decoded as UTF-8 and then stored as a string.
  try {
    const cp1251Bytes = iconv.encode(input, 'win1251');
    const utf8 = cp1251Bytes.toString('utf8');
    if (
      utf8 !== input &&
      (hasCyrillic(utf8) || (!hasMojibakeSigns(utf8) && !hasReplacementChar(utf8)))
    ) {
      return utf8;
    }
  } catch {}
  return input;
}
export function normalizeText(input: string | Buffer | null | undefined, maxLength = 160): string {
  if (input == null) return '';
  const raw = Buffer.isBuffer(input)
    ? decodeBufferPossibleCp1251(input)
    : repairMojibake(String(input));
  return sanitizeText(raw, maxLength);
}
export function normalizeNullable(input: string | Buffer | null | undefined, maxLength = 160): string | null {
  const value = normalizeText(input, maxLength);
  return value.length > 0 ? value : null;
}
```

## ESLint root config files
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

