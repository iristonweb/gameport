# GAMEPORT - Architecture (актуально на 1378d60)

## Stack
Next.js 16 App Router + Turbopack, TypeScript strict, Tailwind, Radix/shadcn, Framer Motion, TanStack Query+Table, Recharts, cmdk.

## Data
Neon Postgres via Drizzle (packages/db). neon-http: БЕЗ interactive transactions; атомарные single-statement UPDATE...RETURNING для кредитов/списаний.

## Auth
Единый источник истины: кастомный Steam OpenID 2.0 + JWT-сессии (jose), fail-closed session-server. next-auth присутствует (6 refs) но НЕ источник истины - изолировать/удалить (I3). Local email/password аккаунты как дополнение.

## Economy
vote -> credits (vote-budget: base + PRO bonus + social cap), wallet, credits-shop (owner products, RCON delivery), neon-http-safe debit/refund, идемпотентность по orderId.

## Payments
Robokassa checkout + webhook (HMAC verify), PRO subscribe, promo apply, referrals. PAYMENT_PROVIDER / PAYMENT_PROVIDER_MODE env.

## Monitoring
Steam GetServerList poll (src/lib/steam-refresh.ts) + serverStatusSnapshots; gamedig A2S + bullmq + ioredis worker (workers/) для пинга/истории; cron/daily-refresh. AUTH_STEAM_API_KEY обязателен (прод сейчас Forbidden -> проверить ключ и Vercel env).

## Storage / Media
Vercel Blob (admin upload); server banner/logo через /api/v1.1/server/media; hero = /hero-survival.png (fs-probe в app/page.tsx).

## Security
Zod всюду; rate-limit (Upstash); HMAC (webhook/worker); RCON_ENCRYPTION_KEY; proxy.ts (Next16 canonical middleware); env-имена не светятся в UI.

## Deploy
Vercel (прод alias gameport-tau / gameport-brown = один проект). GitHub push -> auto-deploy; vercel --prod вручную. CI = GitHub Actions build+typecheck.
