# GAMEPORT
Премиум-портал мониторинга игровых серверов (DayZ, Rust, CS2, STALKER 2). Конкурент WARGM.RU.
## Стек
Next.js 16 (App Router) · TypeScript strict · Tailwind · Drizzle (PostgreSQL) · jose (JWT) · gamedig (A2S) · Recharts · TanStack Table · cmdk
## Маршруты
/ · /games · /games/[slug] · /servers · /servers/[id] · /projects · /wipes · /giveaways · /promocodes · /blog · /tools · /docs/api · /dashboard · /login · /rules · /terms · /privacy
## Auth
Собственный Steam OpenID 2.0 (без next-auth): редирект → check_authentication (POST) → HMAC state-cookie против CSRF → JWT (jose, httpOnly, 7 дней). Middleware закрывает /dashboard/*.
## Запуск
pnpm install
pnpm dev
## Переменные (.env.local)
AUTH_SECRET (64 hex, обязательно) · DATABASE_URL · AUTH_STEAM_API_KEY (опц.) · WORKER_INTERVAL
## БД
pnpm db:migrate   # применить миграции (вкл. giveaway_entries)
pnpm db:seed      # наполнить данными
## Worker (отдельный процесс)
pnpm worker       # gamedig A2S polling каждые WORKER_INTERVAL сек
## Деплой (Vercel)
1. Settings → Environment Variables: AUTH_SECRET, DATABASE_URL, AUTH_STEAM_API_KEY
2. Redeploy
3. Прогнать pnpm db:migrate против прод-БД
4. Worker деплоить отдельно (Railway / Fly.io / VPS): pnpm worker