# GAMEPORT Audit Baseline

Generated: 2026-12-16 17:24:41 +03:00
Repository root: C:\projects\GAMEPORT

## Runtime
```text
ERROR: Имя "yarn" не распознано как имя командлета, функции, файла сценария или выполняемой программы. Проверьте правильность написания имени, а также наличие и правильность пути, после чего повторите попытку.
```

## Git state
```text
## main...origin/main
 M .gitignore
 M app/api/health/route.ts
 M package.json
 M pnpm-lock.yaml
?? .nvmrc
?? app/api/v1.1/health/
?? components/
?? docs/API-V1.1.md
?? docs/DATA-MODEL.md
?? docs/MONITORING.md
?? docs/PLAN-GAMEPORT.md
?? docs/RISK-REGISTER.md
?? docs/SECURITY-P0.md
?? lib/
?? middleware.ts
?? scripts/checks/
?? scripts/codemod/
origin	https://github.com/iristonweb/gameport.git (fetch)
origin	https://github.com/iristonweb/gameport.git (push)
e68442c fix(I11): resilient /servers page recovery; feat(I10 S2a): shop products endpoint; fix(I2c): mass-max dedup/non-overlap chunks; chore: Steam API probe; docs: roadmap I11/I10 S2a
```

## Package manager files
```text
package.json
pnpm-lock.yaml
```

## Top-level source directories
```text
app
components
docs
lib
scripts
src
tests
```

## Pages and layouts
```text
app\layout.tsx
app\page.tsx
app\admin\page.tsx
app\admin\servers\page.tsx
app\blog\page.tsx
app\blog\[slug]\page.tsx
app\dashboard\layout.tsx
app\dashboard\page.tsx
app\dashboard\add-server\page.tsx
app\dashboard\admin\page.tsx
app\dashboard\analytics\page.tsx
app\dashboard\billing\page.tsx
app\dashboard\claim\page.tsx
app\dashboard\credits-shop\page.tsx
app\dashboard\premium\page.tsx
app\dashboard\profile\page.tsx
app\dashboard\projects\page.tsx
app\dashboard\referrals\page.tsx
app\dashboard\shop\page.tsx
app\dashboard\subscriptions\page.tsx
app\dashboard\tickets\page.tsx
app\dashboard\wallet\page.tsx
app\docs\api\page.tsx
app\docs\plugins\page.tsx
app\docs\widgets\page.tsx
app\games\page.tsx
app\games\[slug]\page.tsx
app\giveaways\page.tsx
app\login\page.tsx
app\offer\page.tsx
app\privacy\page.tsx
app\projects\page.tsx
app\promocodes\page.tsx
app\rating\page.tsx
app\rules\page.tsx
app\servers\page.tsx
app\servers\[id]\page.tsx
app\servers\[id]\credits-shop\page.tsx
app\servers\[id]\shop\page.tsx
app\terms\page.tsx
app\tools\page.tsx
app\wipes\page.tsx
```

## API routes
```text
app\api\admin\audit\route.ts
app\api\admin\export\route.ts
app\api\admin\notify-test\route.ts
app\api\admin\servers\route.ts
app\api\admin\settings\route.ts
app\api\admin\subscriptions\route.ts
app\api\admin\upload\route.ts
app\api\admin\[resource]\route.ts
app\api\auth\discord\callback\route.ts
app\api\auth\logout\route.ts
app\api\auth\steam\callback\route.ts
app\api\auth\steam\login\route.ts
app\api\auth\telegram\callback\route.ts
app\api\cron\daily-refresh\route.ts
app\api\diag\session\route.ts
app\api\health\route.ts
app\api\v1\giveaways\[id]\enter\route.ts
app\api\v1\me\role\route.ts
app\api\v1\premium\autovote\route.ts
app\api\v1\premium\autovote\run\route.ts
app\api\v1\premium\me\route.ts
app\api\v1\server\vote\route.ts
app\api\v1\server\[id]\reviews\route.ts
app\api\v1\tickets\route.ts
app\api\v1.1\auth\login\route.ts
app\api\v1.1\auth\register\route.ts
app\api\v1.1\deploy\route.ts
app\api\v1.1\games\route.ts
app\api\v1.1\health\route.ts
app\api\v1.1\me\route.ts
app\api\v1.1\me\avatar\route.ts
app\api\v1.1\me\email\route.ts
app\api\v1.1\me\password\route.ts
app\api\v1.1\me\social\bonus\check\route.ts
app\api\v1.1\me\social\bonus\status\route.ts
app\api\v1.1\me\social\discord\start\route.ts
app\api\v1.1\promo\apply\route.ts
app\api\v1.1\referrals\me\route.ts
app\api\v1.1\server\add\route.ts
app\api\v1.1\server\apikeys\route.ts
app\api\v1.1\server\badge\route.ts
app\api\v1.1\server\boost\route.ts
app\api\v1.1\server\boosts\route.ts
app\api\v1.1\server\catalog\route.ts
app\api\v1.1\server\claim\check\route.ts
app\api\v1.1\server\claim\start\route.ts
app\api\v1.1\server\claims\route.ts
app\api\v1.1\server\media\route.ts
app\api\v1.1\server\mine\route.ts
app\api\v1.1\server\status\route.ts
app\api\v1.1\shop\checkout\route.ts
app\api\v1.1\shop\credits\checkout\route.ts
app\api\v1.1\shop\credits\products\route.ts
app\api\v1.1\shop\payments\route.ts
app\api\v1.1\shop\products\route.ts
app\api\v1.1\shop\[serverId]\products\route.ts
app\api\v1.1\wallet\route.ts
app\api\v1.1\webhooks\robokassa\route.ts
```

## Sanitized dangerous pattern scan
Values are intentionally not printed. Only file, line and matched pattern are recorded.
Note: components/gameport/SanitizedHtml.tsx is the approved centralized rendering boundary.
```text
No matches
```

## Environment variable names referenced (values not printed)
```text
ADMIN_EMAILS
ADMIN_STEAM_ID
AUTH_SECRET
AUTH_STEAM_API_KEY
BASE_PATH
CRON_SECRET
DATABASE_URL
DIRECT_URL
DISCORD_BOT_TOKEN
DISCORD_CLIENT_ID
DISCORD_CLIENT_SECRET
DISCORD_GUILD_IDS
DISCORD_INVITE_URL
DISCORD_REDIRECT_URI
DISCORD_WEBHOOK_URL
E2E_BASE_URL
GP_ADMIN_EMAIL
GP_ADMIN_PASSWORD
GP_ADMIN_STEAM_ID
GP_ADMIN_STEAM_IDS
GP_ADMIN_USERNAME
GP_DIAG_SECRET
IMPORT_ENRICH
IMPORT_PER_GAME
LOG_LEVEL
MASS_MAX_LIMIT
NEXT_PUBLIC_SITE_URL
NEXTAUTH_SECRET
NODE_ENV
PAYMENT_PROVIDER
PORT
RCON_ENCRYPTION_KEY
REDIS_URL
REPL_ID
ROBOKASSA_LOGIN
ROBOKASSA_PASSWORD_1
ROBOKASSA_PASSWORD_2
ROBOKASSA_TEST
SMTP_FROM
SMTP_HOST
SMTP_PASS
SMTP_PORT
SMTP_USER
SOCIAL_BONUS_CAP
SOCIAL_BONUS_DISCORD_VOTES
SOCIAL_BONUS_TELEGRAM_VOTES
TELEGRAM_BOT_TOKEN
TELEGRAM_BOT_USERNAME
TELEGRAM_CHANNEL_IDS
TELEGRAM_CHAT_ID
UPSTASH_REDIS_REST_TOKEN
UPSTASH_REDIS_REST_URL
VERCEL_DEPLOYMENT_ID
VERCEL_GIT_COMMIT_SHA
VERCEL_REGION
VOTE_GLOBAL_CAP
WORKER_CONCURRENCY
WORKER_POLL_MS
```

## Typecheck
```text

> @gameport/web@0.1.0 typecheck C:\projects\GAMEPORT
> tsc --noEmit
```

## Lint
```text
ERROR:
```

## Build
```text
ERROR:
```

