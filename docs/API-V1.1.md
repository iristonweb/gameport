# GAMEPORT REST API inventory (generated)

Generated: 2026-12-21T22:45:28.504Z

Source of truth. Generated from real files under `app/api/**/route.ts`.

Signals:
- `session` = Steam/local session guard
- `apikey` = X-Api-Key verification signal
- `hmac` = signature verification signal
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
| GET | `/api/v1.1/games` | anon:120/min |
| GET | `/api/v1.1/health` | anon:120/min |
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
| GET | `/api/v1.1/server/catalog` | anon:120/min |
| POST | `/api/v1.1/server/claim/check` | zod |
| POST | `/api/v1.1/server/claim/start` | rate, zod |
| GET | `/api/v1.1/server/claims` | anon:120/min |
| POST | `/api/v1.1/server/media` | rate, zod |
| GET | `/api/v1.1/server/mine` | session, anon:120/min |
| GET | `/api/v1.1/server/status` | rate, zod |
| GET | `/api/v1.1/shop/[serverId]/products` | anon:120/min |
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

### Public GET without anonymous throttle
- `/api/v1.1/deploy`
- `/api/v1.1/referrals/me`

### Credential routes without brute-force throttle
- `/api/v1.1/me/avatar` (GET, POST, PUT, PATCH, DELETE)

### Mutation endpoints without session/apikey signal
- `/api/admin/servers`
- `/api/admin/upload`
- `/api/auth/discord/callback`
- `/api/auth/logout`
- `/api/cron/daily-refresh`
- `/api/cron/retry-delivery`
- `/api/v1.1/auth/login`
- `/api/v1.1/auth/register`
- `/api/v1.1/me/avatar`
- `/api/v1.1/me/social/bonus/check`
- `/api/v1.1/server/boost`
- `/api/v1.1/server/claim/check`
- `/api/v1.1/server/claim/start`
- `/api/v1.1/server/media`
- `/api/v1.1/shop/credits/checkout`
- `/api/v1.1/shop/credits/products`
- `/api/v1.1/webhooks/robokassa`
- `/api/v1/premium/autovote`
- `/api/v1/server/vote`
