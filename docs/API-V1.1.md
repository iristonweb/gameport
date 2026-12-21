# GAMEPORT REST API inventory (generated)

Generated: 2026-12-21T22:21:38.443Z

This file is generated from real route files under `app/api/**/route.ts`.
It is the source of truth for API surface, auth signals, rate limits and missing guards.

| Methods | Path | Signals |
|---|---|---|
| POST | `/api/v1.1/auth/login` | rate, zod |
| POST | `/api/v1.1/auth/register` | rate, zod |
| GET | `/api/v1.1/deploy` | public |
| GET | `/api/v1.1/diag/a2s` | rate, zod |
| GET | `/api/v1.1/games` | public |
| GET | `/api/v1.1/health` | public |
| GET, PATCH | `/api/v1.1/me` | session, rate, zod |
| GET, POST, PUT, PATCH, DELETE | `/api/v1.1/me/avatar` | public |
| POST | `/api/v1.1/me/email` | session, rate, zod |
| POST | `/api/v1.1/me/password` | session, rate, zod |
| POST | `/api/v1.1/me/social/bonus/check` | rate, zod |
| GET | `/api/v1.1/me/social/bonus/status` | session, rate |
| GET | `/api/v1.1/me/social/discord/start` | session |
| POST | `/api/v1.1/pro/subscribe` | session, rate, zod |
| POST | `/api/v1.1/promo/apply` | session, rate, zod |
| GET | `/api/v1.1/referrals/me` | session |
| GET | `/api/v1.1/search` | rate |
| POST | `/api/v1.1/server/add` | session, rate, zod |
| GET, POST, DELETE | `/api/v1.1/server/apikeys` | session, zod |
| GET | `/api/v1.1/server/badge` | rate, zod |
| POST | `/api/v1.1/server/boost` | rate, zod |
| GET | `/api/v1.1/server/boosts` | session |
| GET | `/api/v1.1/server/catalog` | public |
| POST | `/api/v1.1/server/claim/check` | zod |
| POST | `/api/v1.1/server/claim/start` | rate, zod |
| GET | `/api/v1.1/server/claims` | public |
| POST | `/api/v1.1/server/media` | rate, zod |
| GET | `/api/v1.1/server/mine` | session |
| GET | `/api/v1.1/server/status` | rate, zod |
| GET | `/api/v1.1/shop/[serverId]/products` | public |
| POST | `/api/v1.1/shop/checkout` | session, rate, zod |
| POST | `/api/v1.1/shop/credits/checkout` | rate, zod |
| GET, POST | `/api/v1.1/shop/credits/products` | rate, zod |
| GET | `/api/v1.1/shop/payments` | session |
| GET, POST, DELETE | `/api/v1.1/shop/products` | session, rate, zod |
| GET | `/api/v1.1/wallet` | session |
| POST | `/api/v1.1/webhooks/robokassa` | public |

## Public v1.1 routes patched with anonymous rate limit in I8

- `/api/v1.1/search`

## Mutation endpoints without explicit session/apikey signal

- `/api/v1.1/auth/login` (POST)
- `/api/v1.1/auth/register` (POST)
- `/api/v1.1/me/avatar` (GET, POST, PUT, PATCH, DELETE)
- `/api/v1.1/me/social/bonus/check` (POST)
- `/api/v1.1/server/boost` (POST)
- `/api/v1.1/server/claim/check` (POST)
- `/api/v1.1/server/claim/start` (POST)
- `/api/v1.1/server/media` (POST)
- `/api/v1.1/shop/credits/checkout` (POST)
- `/api/v1.1/shop/credits/products` (GET, POST)
- `/api/v1.1/webhooks/robokassa` (POST)

## Read endpoints without rate limit signal

- `/api/v1.1/deploy`
- `/api/v1.1/games`
- `/api/v1.1/health`
- `/api/v1.1/me/avatar`
- `/api/v1.1/me/social/discord/start`
- `/api/v1.1/referrals/me`
- `/api/v1.1/server/apikeys`
- `/api/v1.1/server/boosts`
- `/api/v1.1/server/catalog`
- `/api/v1.1/server/claims`
- `/api/v1.1/server/mine`
- `/api/v1.1/shop/[serverId]/products`
- `/api/v1.1/shop/payments`
- `/api/v1.1/wallet`

## API routes skipped by I8 guard injection

- app/api/v1.1/games/route.ts (no typed GET req)
- app/api/v1.1/health/route.ts (no typed GET req)
- app/api/v1.1/pro/subscribe/route.ts (already rate limited)
- app/api/v1.1/promo/apply/route.ts (already rate limited)
- app/api/v1.1/server/add/route.ts (already rate limited)
- app/api/v1.1/server/apikeys/route.ts (no typed GET req)
- app/api/v1.1/server/badge/route.ts (already rate limited)
- app/api/v1.1/server/boost/route.ts (already rate limited)
- app/api/v1.1/server/boosts/route.ts (no typed GET req)
- app/api/v1.1/server/catalog/route.ts (no typed GET req)
- app/api/v1.1/server/claim/check/route.ts (no typed GET req)
- app/api/v1.1/server/claim/start/route.ts (already rate limited)
- app/api/v1.1/server/claims/route.ts (no typed GET req)
- app/api/v1.1/server/media/route.ts (already rate limited)
- app/api/v1.1/server/mine/route.ts (no typed GET req)
- app/api/v1.1/server/status/route.ts (already rate limited)
- app/api/v1.1/shop/checkout/route.ts (already rate limited)
- app/api/v1.1/shop/credits/checkout/route.ts (already rate limited)
- app/api/v1.1/shop/credits/products/route.ts (already rate limited)
- app/api/v1.1/shop/payments/route.ts (no typed GET req)
- app/api/v1.1/shop/products/route.ts (already rate limited)
- app/api/v1.1/shop/[serverId]/products/route.ts (no typed GET req)
- app/api/v1.1/wallet/route.ts (no typed GET req)
