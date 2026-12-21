# GAMEPORT REST API inventory (generated)

Generated: 2026-12-21T22:57:55.797Z

Source of truth. Generated from real files under `app/api/**/route.ts`.

## Authentication

Public read endpoints accept an optional server API key:

```http
Authorization: Bearer gp_live_<hex>
```

or:

```http
X-Api-Key: gp_live_<hex>
```

Limits on guarded public reads:

- anonymous: 120 requests/min per IP
- valid key: 1000 requests/min per server key
- invalid key: 401 INVALID_API_KEY

## Signals

- `session` = Steam/local session guard
- `apikey` = API key verification signal
- `key-tier` = public read guard with anonymous/keyed limits
- `secret` = shared secret / HMAC / worker secret signal
- `hmac` = signature-related code signal
- `anon:N/min` = anonymous IP throttle
- `brute:N/min` = credential brute-force throttle
- `rate` = existing custom rate limit
- `zod` = validated body/query

| Methods | Path | Signals |
|---|---|---|
| GET, POST, PATCH, DELETE | `/api/admin/[resource]` | session |
| GET | `/api/admin/audit` | session |
| GET | `/api/admin/export` | session |
| POST | `/api/admin/notify-test` | session |
| PATCH, DELETE | `/api/admin/server-quick` | session |
| GET, POST, PUT, DELETE | `/api/admin/servers` | session, rate, zod |
| GET | `/api/admin/settings` | session, secret |
| POST, GET | `/api/admin/subscriptions` | session, rate, zod |
| POST | `/api/admin/upload` | session, rate |
| GET, POST | `/api/auth/discord/callback` | public |
| GET, POST | `/api/auth/logout` | public |
| GET | `/api/auth/steam/callback` | session |
| GET | `/api/auth/steam/login` | public |
| GET | `/api/auth/telegram/callback` | session, hmac |
| GET, POST | `/api/cron/daily-refresh` | secret |
| GET | `/api/cron/poll-servers` | secret |
| GET | `/api/cron/refresh-cache` | secret |
| GET, POST | `/api/cron/retry-delivery` | secret |
| GET | `/api/diag/db` | secret |
| GET | `/api/diag/session` | session, secret |
| GET | `/api/health` | public |
| POST | `/api/v1.1/auth/login` | rate, zod |
| POST | `/api/v1.1/auth/register` | rate, zod |
| GET | `/api/v1.1/deploy` | public |
| GET | `/api/v1.1/diag/a2s` | secret, rate, zod |
| GET | `/api/v1.1/games` | key-tier |
| GET | `/api/v1.1/health` | key-tier |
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
| GET, POST, DELETE | `/api/v1.1/server/apikeys` | session, anon:120/min, zod |
| GET | `/api/v1.1/server/badge` | rate, zod |
| POST | `/api/v1.1/server/boost` | rate, zod |
| GET | `/api/v1.1/server/boosts` | session, anon:120/min |
| GET | `/api/v1.1/server/catalog` | key-tier |
| POST | `/api/v1.1/server/claim/check` | zod |
| POST | `/api/v1.1/server/claim/start` | rate, zod |
| GET | `/api/v1.1/server/claims` | anon:120/min |
| POST | `/api/v1.1/server/media` | rate, zod |
| GET | `/api/v1.1/server/mine` | session, anon:120/min |
| GET | `/api/v1.1/server/status` | rate, zod |
| GET | `/api/v1.1/shop/[serverId]/products` | key-tier |
| POST | `/api/v1.1/shop/checkout` | session, rate, zod |
| POST | `/api/v1.1/shop/credits/checkout` | rate, zod |
| GET, POST | `/api/v1.1/shop/credits/products` | anon:120/min, zod |
| GET | `/api/v1.1/shop/payments` | session, anon:120/min |
| GET, POST, DELETE | `/api/v1.1/shop/products` | session, anon:120/min, zod |
| GET | `/api/v1.1/wallet` | session, anon:120/min |
| POST | `/api/v1.1/webhooks/robokassa` | public |
| POST | `/api/v1/giveaways/[id]/enter` | session, rate, zod |
| GET | `/api/v1/me/role` | session |
| PATCH | `/api/v1/premium/autovote` | zod |
| POST | `/api/v1/premium/autovote/run` | session, rate |
| GET | `/api/v1/premium/me` | session |
| POST | `/api/v1/server/[id]/reviews` | session, zod |
| POST | `/api/v1/server/vote` | rate, zod |
| POST, GET | `/api/v1/tickets` | session, rate, zod |

## Remaining gaps

### Public GET without throttle or key tier
- none

### Auth/me mutation without session or brute-force throttle
- `/api/v1.1/auth/login` (POST)
- `/api/v1.1/auth/register` (POST)
- `/api/v1.1/me/avatar` (GET, POST, PUT, PATCH, DELETE)
- `/api/v1.1/me/social/bonus/check` (POST)

### Internal routes without session/apikey/secret/hmac/rate signal
- `/api/v1.1/deploy` (GET)
- `/api/v1.1/webhooks/robokassa` (POST)

## Known dead parallel topology

Root `lib/` and `components/` are still tracked. Two live imports remain:

- `app/blog/[slug]/page.tsx` -> `components/gameport/SanitizedHtml`
- `tests/unit/db/dedupe.test.ts` -> `lib/db/dedupe`

They must be moved to `src/` before the root directories can be purged.
