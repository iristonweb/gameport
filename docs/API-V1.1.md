# GAMEPORT REST API inventory (generated)

Generated: 2026-12-21T22:15:00.755Z

This file is generated from real route files under `app/api/**/route.ts`.
Do not treat older handwritten docs as authoritative until this inventory is mirrored there.

| Methods | Path | Signals |
|---|---|---|
| GET, POST, PATCH, DELETE | `/api/admin/[resource]` | session |
| GET | `/api/admin/audit` | session |
| GET | `/api/admin/export` | session |
| POST | `/api/admin/notify-test` | session |
| PATCH, DELETE | `/api/admin/server-quick` | session |
| GET, POST, PUT, DELETE | `/api/admin/servers` | rate, zod |
| GET | `/api/admin/settings` | session |
| POST, GET | `/api/admin/subscriptions` | session, rate, zod |
| POST | `/api/admin/upload` | rate |
| GET, POST | `/api/auth/discord/callback` | public |
| GET, POST | `/api/auth/logout` | public |
| GET | `/api/auth/steam/callback` | session |
| GET | `/api/auth/steam/login` | public |
| GET | `/api/auth/telegram/callback` | session, hmac |
| GET, POST | `/api/cron/daily-refresh` | public |
| GET | `/api/cron/poll-servers` | public |
| GET | `/api/cron/refresh-cache` | public |
| GET, POST | `/api/cron/retry-delivery` | public |
| GET | `/api/diag/db` | public |
| GET | `/api/diag/session` | session |
| GET | `/api/health` | public |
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
| GET | `/api/v1.1/search` | public |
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
| POST | `/api/v1/giveaways/[id]/enter` | session, rate, zod |
| GET | `/api/v1/me/role` | session |
| PATCH | `/api/v1/premium/autovote` | zod |
| POST | `/api/v1/premium/autovote/run` | session, rate |
| GET | `/api/v1/premium/me` | session |
| POST | `/api/v1/server/[id]/reviews` | session, zod |
| POST | `/api/v1/server/vote` | rate, zod |
| POST, GET | `/api/v1/tickets` | session, rate, zod |

## Mutation endpoints without explicit session/apikey signal

- `/api/admin/servers` (GET, POST, PUT, DELETE)
- `/api/admin/upload` (POST)
- `/api/auth/discord/callback` (GET, POST)
- `/api/auth/logout` (GET, POST)
- `/api/cron/daily-refresh` (GET, POST)
- `/api/cron/retry-delivery` (GET, POST)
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
- `/api/v1/premium/autovote` (PATCH)
- `/api/v1/server/vote` (POST)

## Read endpoints without rate limit signal

- `/api/admin/[resource]`
- `/api/admin/audit`
- `/api/admin/export`
- `/api/admin/settings`
- `/api/auth/discord/callback`
- `/api/auth/logout`
- `/api/auth/steam/callback`
- `/api/auth/steam/login`
- `/api/auth/telegram/callback`
- `/api/cron/daily-refresh`
- `/api/cron/poll-servers`
- `/api/cron/refresh-cache`
- `/api/cron/retry-delivery`
- `/api/diag/db`
- `/api/diag/session`
- `/api/health`
- `/api/v1.1/deploy`
- `/api/v1.1/games`
- `/api/v1.1/health`
- `/api/v1.1/me/avatar`
- `/api/v1.1/me/social/discord/start`
- `/api/v1.1/referrals/me`
- `/api/v1.1/search`
- `/api/v1.1/server/apikeys`
- `/api/v1.1/server/boosts`
- `/api/v1.1/server/catalog`
- `/api/v1.1/server/claims`
- `/api/v1.1/server/mine`
- `/api/v1.1/shop/[serverId]/products`
- `/api/v1.1/shop/payments`
- `/api/v1.1/wallet`
- `/api/v1/me/role`
- `/api/v1/premium/me`
