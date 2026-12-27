# GAMEPORT — Х   Т (2026-12-27)

## ССТЯ: 
- pnpm typecheck: 0 ошибок
- pnpm test: 42/42 (10 файлов)
- pnpm build: OK
- род https://gameport-tau.vercel.app задеплоен; mojibake=0 на /, /rating, /servers, /games, /projects
- оследние коммиты: cba6a25 (encoding fix + регресс-тест), 71a0ad2 (редактирование проекта),
  0e16662 (admin social diag), 8fb0d9e (telegram hash + notify), 3c29622 (steam claim HTTPS),
  8fda8c7 + c5d949c (ownership project-first), 043836a (навигация)

##  ( ШТЬ)
1. Ownership project-first: src/lib/claims.ts -> isOwnerOfServer(), listOwnedServerIds().
   Сервер принадлежит владельцу проекта  verified claim. Pending claim и
   serverModeration.submitterId владения  дают.
2. src/lib/security/rate-limit.ts экспортирует ТЬ rateLimit(key,limit,windowMs) и sha256(text).
   х импортируют 45+ роутов. айл не перезаписывать.
3. одировка: UTF-8 без BOM, LF. редохранитель: tests/encoding-mojibake.test.ts.
    PowerShell писать файлы ТЬ через [System.IO.File]::WriteAllText(..., UTF8(false))
   плюс нормализация (-replace "`r`n", "`n").
4. PowerShell: "} else {" на одной строке; linux-команд (head, ||, ls -la) нет;
   git add путей с [id] — в кавычках.
5. : drizzle-kit push  запускать (в журнале дубли 0001_*). зменения схемы =
   drizzle-kit generate + migrate, либо точечный идемпотентный ALTER через tsx-скрипт.
6. иагностика: GET /api/admin/social/diag, GET /api/admin/telegram/discovery,
   POST /api/admin/notify/test. оступ: owner-сессия  заголовок x-gp-diag=GP_DIAG_SECRET
    x-diag-secret=DIAG_SECRET. /api/diag/* закрыт proxy.ts (нужен DIAG_SECRET).
7. Discord и Telegram Ы до переезда на VPS (решение владельца). устые env = норма.
8. .env.local в gitignore; секреты в чат и репозиторий не попадают.

## СТШСЯ  ( Я)
### P1 — аннер проекта (H1)
айлы: packages/db/src/schema/index.ts (projects + banner text); точечный ALTER-скрипт;
app/api/v1.1/projects/[id]/route.ts и projects/create/route.ts (zod banner);
src/components/projects/EditProjectForm.tsx и AddProjectForm.tsx;
app/dashboard/projects/[id]/page.tsx и [id]/edit/page.tsx; app/projects/[slug]/page.tsx.
ритерий: колонка есть; PATCH сохраняет; видно в кабинете и на публичной странице;
typecheck+test+build зелёные; деплой.
### P2 — getMyProducts на SQL-агрегат (J) — ЗАКРЫТ 2026-12-28 (e6ca8b9)
айл: src/lib/dashboard/data.ts. брать full-scan таблиц, сделать агрегат как в getProjects.
### P3 — нификация diag-секретов (K)
айлы: proxy.ts, app/api/admin/**, .env.example. ешение: один GP_DIAG_SECRET везде,
DIAG_SECRET оставить алиасом proxy или убрать; описать в docs.
### P4 — Claim не-Steam игр (L)
verifyChallenge работает через Steam GetServerDetails (HTTPS) + UDP-фолбэк (мёртв на Vercel).
ля игр вне Steam: HTTP-pusher плагин или ручная модерация; описать в docs/plugins.
### P5 — Соц-env на VPS (I)
Telegram: TELEGRAM_CHANNEL_IDS, TELEGRAM_CHAT_ID, ADMIN_TELEGRAM_CHAT_ID;
BotFather /setdomain <домен>, /delwebhook при Conflict.
Discord: DISCORD_BOT_TOKEN, DISCORD_GUILD_IDS, DISCORD_WEBHOOK_URL, DISCORD_INVITE_URL;
Developer Portal: Server Members Intent + OAuth2 redirect = https://<домен>/api/auth/discord/callback.
роверка: /api/admin/social/diag (все флаги true).
### P6 — аза VPS (M)
docker-compose.yml, packages/worker (gamedig A2S + пинг, 5 мин), workers/delivery (BullMQ).
Web остаётся на Vercel, cron как фолбэк. Шаги в README раздел VPS.
### P7 — онфиг-хвосты
окально пусты UPSTASH_REDIS_REST_URL/TOKEN (rate-limit на memory-фолбэке) и ROBOKASSA_*
(платежи в тест-режиме). аполнять только при необходимости локальных проверок.
### P8 — борка корня
усор: REVIEW_BUNDLE.md, CRITICAL_*.md, FINAL_*.md, P0_*.md, PAY_RCON_*.md, TOP_FINDINGS.md,
.gameport-backups/, .fix-backup-*/, .hardening-backup-*/, .archive/, *.bak-*, tsconfig.tsbuildinfo.
редложение: перенести в .archive/ или удалить, маски добавить в .gitignore. docs/ и AUDIT.md не трогать.

## ЫСТЫ СТТ   Т
ромпт: "епозиторий github.com/iristonweb/gameport, папка C:\projects\GAMEPORT.
рочитай docs/HANDOFF.md и продолжай с задачи P1. кружение: Windows PowerShell, pnpm,
vercel CLI привязан. Секция  обязательна."
роверка состояния: git log --oneline -5; pnpm typecheck; pnpm test; pnpm build
##  ССС (2026-12-28): ALL_GREEN
- оммит 9275af0: projects.banner в  подтверждён (BANNER_COLUMN_OK), дубли PATCH убраны.
- typecheck=0, tests=42/42, build=0; prod /,/projects,/rating,/servers,/games = 200.
- H1 (баннер проекта) ЫТ: schema+DB+CREATE+PATCH+EditForm+dashboard+public.
- Telegram настроен: @gmportbot, канал -1005997380361, чат -1006009050665, админ 7721546748; notify=sent.
- СТСЬ: P2 getMyProducts агрегат; P3 diag secrets unify; P4 claim non-Steam; P6 VPS; P8 уборка корня.
- Discord на паузе до VPS.

## СЕССИЯ (2026-12-28): P2 ЗАКРЫТ
- Коммит e6ca8b9: getMyProducts переведён на SQL-агрегат — один запрос
  products JOIN servers JOIN projects WHERE p.owner_id, ORDER BY pr.created_at DESC, pr.name ASC.
  Full-scan таблиц servers/products убран (было 3 запроса + фильтрация в JS).
- Паттерн как в getProjects: db.execute(sql`...`), нормализация rows ?? res, catch -> null.
  Семантика сохранена: товары без сервера и вне проектов владельца не попадают (INNER JOIN).
- Регресс-тест: tests/unit/data/dashboard-products.test.ts — мок db: один агрегат,
  ноль db.select (защита от возврата full-scan), маппинг rows (pg shape и bare array), [] и null.
- Проверки: typecheck=0, tests=47/47 (11 файлов, было 42/42), build=0.
- ОСТАЛОСЬ: P3 diag secrets unify; P4 claim non-Steam; P6 VPS; P8 уборка корня.
- Discord на паузе до VPS.
