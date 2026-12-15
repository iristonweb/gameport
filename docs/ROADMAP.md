# GAMEPORT - Roadmap (итерации)

I0 docs+аудит (ЭТОТ коммит): актуализировать docs, зафиксировать палитру/архитектуру/runbook/API. Без UI-изменений.
I1 Дизайн-унификация: применить ролевую карту DESIGN-SYSTEM; убрать paper/forest/acid; единые карточки/типографика/кнопки; зелёный только статус; hero-арт сохранить. Приёмка: скриншоты до/после, 0 вхождений #C9F24D/#F2F1EA/#0E2A1F вне статус-семантики.
I2 Мониторинг: проверить AUTH_STEAM_API_KEY (local+Vercel); wiring gamedig-воркера (bullmq) + cron -> снапшоты/пинг; оживить /servers/[id] графиком Recharts; диверсификация топа по играм (ROW_NUMBER PARTITION BY game_id); фикс игры с 0 серверов.
I3 Экономика+auth: единый auth (убрать next-auth); end-to-end платёж->выдача->возврат без дублей; Robokassa webhook verify; vote-budget/cooldown аудит; промокоды/розыгрыши admin.
I4 Сообщество/контент: Discord/Telegram бонус verify; тикеты SLA; блог SEO; утилиты polish.
I5 API v1.1: OpenAPI-контракт; rate-limit/HMAC аудит; синхрон docs/api.
I6 Perf/SEO/a11y/mobile/PWA/observability: Lighthouse>=90, meta/OG, focus/aria, touch, Sentry, CI green, домен/алиас.

Правило: каждая итерация = малые коммиты + pnpm build + деплой + скрин-проверка; откат через backup-ветку; никаких слепых replace.

## Дополнение v2 (запрос: массовый RU-импорт + админка/главная)
I2b Массовый импорт: seed games (RU-популярные ~50) с steamAppId + isFeatured; поднять limitPerGame (200+); частый поллинг (GitHub Actions */10, т.к. Hobby cron = раз в сутки); наполнить servers по всем играм; убрать 0-серверные игры.
I3a Админка+главная: починить видимость users и прочих ресурсов в /admin ([resource] route + role/ADMIN_STEAM_ID/ADMIN_EMAILS); вернуть игры+серверы на главную (isFeatured / getData catch).
Приёмка I2b: /games все игры с ненулевыми счётчиками; /servers большой каталог; топ главной = разные игры.
Приёмка I3a: /admin users непустой; главная игры+серверы видны.