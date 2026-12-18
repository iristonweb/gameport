# GAMEPORT Neon -> Supabase migration
## Цель
- Supabase = основная боевая БД.
- Neon = архив для одноразового экспорта.
- Публичные страницы/API = cache-first, чтобы не бить по лимитам на каждый запрос.
## Диагноз
- Neon Free: network transfer 5.74/5 GB -> Limit reached, resets ~14 days.
- Данные целы (storage 170 MB). Все внешние соединения падают quota.
- Прод Vercel читает Supabase (1 owner, 53 games, 0 servers).
## Разблокировка Neon (одно из)
1. Upgrade Neon (снимает лимит сразу).
2. Дождаться сброса transfer (~14 дней).
3. Верный Neon URL другого проекта через NEON_RESTORE_URL (только в память сессии).
4. Отвязать Neon branch от Vercel Production, чтобы интеграция не вернула прод на locked Neon.
## Dry-run
cd C:\projects\GAMEPORT
npx tsx scripts/db/neon-full-migration.ts
## Apply (после разблокировки)
$env:APPLY='true'
$env:CONFIRM_FULL_MIGRATION='MIGRATE_ALL_TO_SUPABASE'
npx tsx scripts/db/neon-full-migration.ts
## Что переносится
users (все общие колонки: balance/credits/boosters/is_pro/premium_*/bonus_votes/auto_vote/votes_*/discord/telegram/vk/email/role),
games (маппинг slug/name), accounts (provider identities без токенов), servers (remap game_id),
user-scoped таблицы (projects/transactions/shop_orders/tickets/vote_history/...).
Все Neon-таблицы архивируются в logs/migration-archive/... (JSONL,敏感 колонки маскированы).
## Не переносится (безопасность)
sessions, verification_tokens, OAuth access/refresh tokens.
Локальные пароли: если в Supabase нет password_hash -> email/пароль юзерам нужен reset.
## Anti-quota после миграции
- Главная читает home_stats_cache / game_catalog_cache / server_catalog_cache.
- /api/cron/refresh-cache обновляет кэш (CRON_SECRET).
- GitHub Actions дергает cron каждые 5 минут (secret CRON_SECRET).
- A2S/gamedig только в воркере, не в request path.
- Публичные API: s-maxage / stale-while-revalidate; ЛК/биллинг: no-store.
- Supabase serverless: transaction pooler :6543?pgbouncer=true&connection_limit=1, без sslmode.