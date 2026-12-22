# GAMEPORT Deployment

Generated: 2026-12-22T19:13:29.074Z

## Target

- Platform: Vercel
- Region: fra1
- Build command: pnpm build
- Install command: pnpm install --frozen-lockfile

## Crons

- /api/cron/daily-refresh @ 0 0 * * *
- /api/cron/retry-delivery @ 30 3 * * *

## Environment variables

Set these in Vercel Project Settings -> Environment Variables.
Do not commit `.env.local` or any secret file.

### Required now

- `AUTH_SECRET`
- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`
- `RCON_ENCRYPTION_KEY`
- `WEBHOOK_HMAC_SECRET`
- `WORKER_SHARED_SECRET`
- `VERCEL_OIDC_TOKEN`
- `WORKER_POLL_MS`
- `WORKER_CONCURRENCY`
- `AUTH_STEAM_API_KEY`
- `REDIS_URL`
- `CRON_SECRET`
- `ADMIN_STEAM_ID`
- `GP_DIAG_SECRET`
- `DATABASE_URL`
- `DIRECT_URL`

### Deferred until VPS/domain/Robokassa contract

- `ROBOKASSA_LOGIN`
- `ROBOKASSA_PASSWORD_1`
- `ROBOKASSA_PASSWORD_2`
- `ROBOKASSA_TEST`

## Pre-deploy checks

```bash
pnpm typecheck
pnpm test
pnpm build
git status --short
```

## Smoke endpoints

- `/api/health`
- `/api/v1.1/health`
- `/api/v1.1/games`
- `/api/v1.1/server/catalog`
- `/api/v1.1/deploy` must return 403 without `x-cron-secret`

## Notes

- Robokassa webhook is intentionally not enabled in this phase.
- API keys use `gp_live_...`.
- Public reads have anonymous 120/min and keyed 1000/min limits.
- `/api/v1.1/deploy` is gated by `CRON_SECRET`.
- Root `lib/` and `components/` are untracked; runtime architecture is `src/` + `packages/`.
