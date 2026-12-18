# GAMEPORT - статус восстановления (18.12.2026)
## Работает
Supabase: servers=889, server_status_snapshots=889, games=53, users=2.
Кэш: home_stats 889/33224, game_catalog_cache=53, server_catalog_cache=500.
/api/cron/refresh-cache = 200. Главная/каталог/blog = 200. Cache-first + edge s-maxage.
## Заблокировано
Neon (neon-amber-leaf, Free): network transfer 5.74/5 GB, "Resets in 14 days".
Ветка main архивирована, compute не поднимается. Pooler/direct/Console - quota.
Только там остались: остальные users, blog_posts, projects, transactions,
shop_orders, shop_products, tickets, promo_codes, giveaways, vote_history.
## Разблокировка
1) Upgrade Neon (сразу) 2) ждать сброса ~14 дней 3) внешний pg_dump в logs/recover/
## Восстановление после разблокировки
npx tsx scripts/db/neon-full-migration.ts            # dry-run
$env:APPLY='true'; $env:CONFIRM_FULL_MIGRATION='MIGRATE_ALL_TO_SUPABASE'
npx tsx scripts/db/neon-full-migration.ts            # apply, идемпотентно
затем trigger /api/cron/refresh-cache
## Долг безопасности
- Ротировать пароль Supabase (светился в переписке), обновить env локально и в Vercel.
- Отвязать Neon branch от Vercel Production (иначе регресс на locked Neon).
- Добавить CRON_SECRET в GitHub Actions secrets.
- Убрать ssl rejectUnauthorized:false после появления валидного CA.
