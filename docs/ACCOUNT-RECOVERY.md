# GAMEPORT Account Recovery Playbook
## Точный диагноз (по Neon Console)
- Проект: neon-amber-leaf (quiet-cherry-890974...), region AWS US East 1, Plan: Free.
- Причина блокировки: Monthly network transfer 5.74 GB из 5 GB -> "Limit reached", Resets in 14 days.
- Storage 170.72 MB, Compute 8.75 CU-hrs -> данные ЦЕЛЫ, проект не paused/suspended.
- Все pooler/direct соединения отклоняются кодом quota (53000-подобная ошибка transfer).
- Прод Vercel сейчас на Supabase (1 owner-аккаунт). Старые аккаунты живут в этом Neon.
## сверка источника
LOCAL_NEON_HOST_ONLY печатает host:port/db локального Neon URL без пароля.
Сверить с endpoint из Connect в консоли. Если не совпадает с neon-amber-leaf ->
аккаунты в другом проекте; взять строку подключения того проекта и задать только в
память сессии: $env:NEON_RESTORE_URL = '<url>' (НЕ в чат/коммиты/.env в git).
## Защита от регрессии
Отвязать Neon branch main от Vercel Production (Vercel Integrations -> Neon -> disable,
или Neon -> Vercel integration -> убрать production binding). Иначе интеграция может
вернуть прод на заблокированный Neon и снова дать 53000.
## Пути восстановления
1) Upgrade Neon (Launch/Scale) -> лимит снимается мгновенно -> миграция сразу.
2) Дождаться сброса transfer (~14 дней) -> read-only probe пройдёт -> миграция.
3) Попробовать Console SQL Editor: SELECT COUNT(*) FROM users; если проходит - данные
   подтверждены; большие COPY/экспорт не делать при превышенном transfer.
## Миграция (после разблокировки Neon)
Dry-run:
  cd C:\projects\GAMEPORT
  npx tsx scripts/db/neon-account-migration.ts
Apply:
  $env:APPLY='true'
  $env:CONFIRM_ACCOUNT_MIGRATION='RESTORE_ACCOUNTS'
  # опционально связанные user-scoped таблицы:
  # $env:MIGRATE_USER_TABLES='true'
  # если Neon URL другого проекта:
  # $env:NEON_RESTORE_URL='<вставить_в_память_сессии>'
  npx tsx scripts/db/neon-account-migration.ts
## Что переносится
users: все общие колонки (balance, credits, boosters, is_pro, premium_tier,
premium_expires_at, pro_expires_at, bonus_votes, auto_vote, votes_today, last_vote_at,
vote_streak, bonus_multiplier, discord_id/username/verified_at/linked,
telegram_id/username/verified_at/linked, vk_id, email, email_verified, role,
created_at, password_changed_at). role admin/owner в Supabase не понижается.
name/image/custom_image/email дозаполняются только если пустые (не затирается
Steam-синхронизация owner). accounts: provider+provider_account_id без токенов.
## Честные ограничения
- password_hash: в Supabase users колонки нет -> локальные email/пароль пользователи
  получат сброс пароля (PASSWORD_HASH_TARGET_MISSING). Steam-вход восстанавливается полностью.
- sessions и OAuth refresh/access tokens НЕ мигрируются.
- servers/games НЕ в этом скрипте: нужен маппинг games + A2S-валидация (фермы/мохибака
  не тащим). Steam GetServerList пуст даже с appid -> массового источника из Steam нет.