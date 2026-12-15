# GAMEPORT - Runbook

## Deploy
git push origin main -> Vercel auto-deploy (прод alias gameport-tau / gameport-brown). Вручную: vercel --prod. Уникальные gameport-<hash>.vercel.app = URL деплоя, НЕ смена домена; алиас обновляется только при успешном билде.

## Build gate
pnpm build (Next16 Turbopack). При падении смотреть хвост лога; не деплоить красное.

## Rollback
git branch backup/before-<iter>-<stamp> HEAD; git reset --hard <good-commit>; git push --force-with-lease origin HEAD:main; vercel --prod. Последняя стабильная база = 1378d60.

## Env (имена; значения не логировать)
NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_API_URL, DATABASE_URL, DIRECT_URL, AUTH_SECRET, AUTH_URL, UPSTASH_REDIS_REST_URL/TOKEN, RATE_LIMIT_*, RCON_ENCRYPTION_KEY, WEBHOOK_HMAC_SECRET, WORKER_SHARED_SECRET, PAYMENT_PROVIDER(_MODE), AUTH_STEAM_API_KEY, ROBOKASSA_LOGIN/TEST, REDIS_URL, CRON_SECRET, ADMIN_STEAM_ID, ADMIN_EMAILS, GP_DIAG_SECRET. Прод-значения проверить vercel env ls; GetServerList Forbidden = ключ пуст/не проброшен.

## PowerShell-гигиена
НЕ вставлять многострочные here-string/backtick-конструкции в интерактив (рвут парсер и портят файлы). Либо .ps1-файл, либо однострочные скалярные операции. git-вывод не глотать через Out-Null. Нативный stderr не смешивать с ErrorActionPreference=Stop.
