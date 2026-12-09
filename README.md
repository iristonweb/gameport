# GAMEPORT
Премиальный игровой портал: мониторинг серверов (DayZ, Rust, CS2, STALKER 2, 7DTD, ARK, Project Zomboid), каталог, автодонат через RCON, розыгрыши, промокоды.
## Архитектура (текущая фаза: только Vercel, без платных сервисов)
- Web: Next.js 16 на Vercel (serverless).
- Мониторинг: Vercel Cron каждые 10 минут вызывает /api/cron/refresh, который через HTTPS (Steam GetServerList) обновляет онлайн/карты/игроков и пишет снапшоты истории. UDP-опрос (gamedig) и живой пинг появятся на фазе VPS.
- Автодонат: webhook Robokassa проверяет подпись и сразу пытается выдать товар через RCON (исходящий TCP на Vercel разрешён). Неудачи добирает cron /api/cron/retry-delivery каждые 10 минут.
- БД: Neon PostgreSQL (pooled HTTP для web, direct для скриптов).
- Rate-limit: Upstash Redis REST (бесплатный тариф).
- Redis/BullMQ и gamedig-worker: отложены до фазы собственного VPS (docker-compose и Dockerfile уже в репозитории).
Почему cron 10 минут: лимит Hobby-тарифа Vercel. На VPS вернём 5 минут и пинг.
## Stack
- Frontend: Next.js 16 App Router, React 19, TypeScript 5.9, Tailwind 3.4, Shadcn-примитивы
- State: TanStack Query, TanStack Table, cmdk, Recharts
- Auth: Steam OpenID 2.0 с полной верификацией check_authentication + JWT-сессии (jose)
- DB: Drizzle ORM + PostgreSQL (Neon), Zod на входе
- Payments: Robokassa (подходит самозанятому), MD5-подписи, HMAC-проверка webhook
- Delivery: собственный Source RCON TCP-клиент, AES-256-GCM для паролей в БД
- Monitoring: Steam IGameServersService (Vercel), gamedig A2S (фаза VPS)
## Локальная разработка
    pnpm install
    pnpm dev            # web на http://localhost:3000
    pnpm db:covers      # обложки Steam CDN в public/covers
    pnpm db:import      # реальные серверы (нужен AUTH_STEAM_API_KEY)
    node packages/db/verify-monitoring.cjs   # сводка по БД
Cron-эндпоинты локально можно дёрнуть вручную:
    curl -H "Authorization: Bearer <CRON_SECRET из .env.local>" http://localhost:3000/api/cron/refresh
## Переменные окружения
См. .env.example. Обязательные на Vercel (Project Settings - Environment Variables):
| Переменная | Назначение |
|---|---|
| AUTH_SECRET | HMAC/JWT, 64 hex |
| DATABASE_URL | Neon pooled |
| DIRECT_URL | Neon direct |
| NEXT_PUBLIC_SITE_URL | https://ваш-домен |
| AUTH_STEAM_API_KEY | steamcommunity.com/dev/apikey |
| CRON_SECRET | защита cron-маршрутов (сгенерируйте 64 hex) |
| ROBOKASSA_LOGIN, ROBOKASSA_PASSWORD_1, ROBOKASSA_PASSWORD_2 | платежи |
| RCON_ENCRYPTION_KEY | AES-256-GCM, 64 hex |
| UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN | rate-limit |
| WORKER_POLL_MS, WORKER_CONCURRENCY | для фазы VPS |
## Деплой на Vercel
1. git push origin main
2. vercel.com/new - Import репозитория iristonweb/gameport.
3. Framework Next.js определится сам; build: pnpm build; install: pnpm install --frozen-lockfile (уже в vercel.json).
4. Внесите переменные окружения из таблицы выше.
5. Deploy. Crons подхватятся из vercel.json автоматически.
Robokassa: в кабинете укажите ResultURL = https://ваш-домен/api/v1.1/webhooks/robokassa, метод POST.
## Чеки для самозанятого
В кабинете Robokassa подключите интеграцию с приложением Мой налог - чеки формируются автоматически при каждом платеже. Все платежи логируются в таблице payments (amount, currency, externalId, rawPayload) для выгрузок.
## Фаза VPS (позже, когда всё готово)
В репозитории уже есть docker-compose.yml, packages/worker/Dockerfile (gamedig A2S + пинг, опрос каждые 5 минут) и workers/Dockerfile (BullMQ-выдача). На VPS они заменят cron-refresh и дадут живой пинг. Web остаётся на Vercel.
## Безопасность
- Steam OpenID: check_authentication против Valve + проверка return_to/realm против origin
- API-ключи: SHA-256 в БД, plaintext только при создании
- Пароли RCON: AES-256-GCM
- Rate-limit всех мутирующих API (Upstash)
- Голоса: cooldown 12ч, уникальный индекс на день
- Webhook: проверка MD5-подписи Robokassa (Password 2)
- Cron: Bearer CRON_SECRET