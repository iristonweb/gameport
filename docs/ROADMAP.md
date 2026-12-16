# GAMEPORT - Roadmap v3 (полный анализ: данные / визуал / код / безопасность)

## I2b-MAX Массовый сбор (ЭТОТ шаг)
Bulk-upsert серверов чанками 1000 + bulk-снапшоты; ~50 RU-популярных appId; limit=5000/игру; GH Actions poll */10. Приёмка: catalog >> 500, games ~50, топ главной разнообразные.

## I3 Премиум-визуал (в палитре #0D1110 + #FF6A00, зелёный только статус)
Единые карточки/радиусы/тени/типографика (Unbounded+Manrope+mono); hover/focus-ring; skeleton-загрузка; пустые состояния; hero-арт сохранить; микровзаимодействия Framer Motion; адаптив/mobile-touch. Приёмка: скриншоты до/после, нет legacy paper/acid/forest.

## I4 Код-качество
Убрать any/as-any в критичных путях; типизировать API-контракты (zod infer); убрать console.log в прод; декомпозировать большие компоненты; единый data-layer; тесты критичных путей (vote/checkout/webhook). Приёмка: typecheck clean, lint clean, тесты green.

## I5 Безопасность
Аудит: rate-limit на всех мутирующих API; HMAC webhook/worker; RCON-шифрование; секреты не в клиенте; CSRF/origin-check; заголовки (CSP/HSTS/X-Frame); sanitization blog/markdown; idempotency checkout/refund; admin role fail-closed. Приёмка: чек-лист закрыт, secrets-scan clean.

## I6 Perf/SEO/a11y
LCP/CLS оптимизация; meta/OG/canonical; sitemap/robots; aria/focus/contrast; mobile-touch >=44px. Приёмка: Lighthouse >=90.

## I7 Observability/CI
Sentry/error-boundary; structured logs; CI build+typecheck+test green; backup-ветки перед каждой итерацией; домен/алиас зафиксировать.

## Статус: I2b-MAX DONE (79580 servers / 55 games). След: I2c home per-game diversity, I3 visual, I5 blog XSS sanitize.


## I8 Рейтинги и монетизация (спринт следом за I9-CSS)
lib/rating.ts: формула rating (использовать activity_score как кэш); UI: рейтинг на карточках + разбивка на странице сервера; wire boost/VIP в boostBonus; публичная формула в docs/widgets.
## I9 Премиум-визуал
Этот коммит: глобальный premium-CSS (lift/card-shadow/shine/hairline/label), зелёные action-кнопки и заголовки -> оранжевый (статус остаётся зелёным).
Дальше точечно по дампу: редизайн карточек серверов/игр, hero-stats, CTA-блок, таблица /servers, credits-shop формы.

## I10 Продажа игровых товаров (fiat) - см. docs/SHOP-PRODUCTS.md
 S1 schema (shop_orders/payments/promo/delivery + price_rub в shop_products) -> S2 API (products/order/robokassa HMAC webhook/owner CRUD) -> S3 UI (витрина /shop/[serverId] + dashboard) -> S4 billing (комиссии, payouts, промокоды). Каждый слой отдельным ходом с build-gate и backup-веткой.
## I9-media устойчивые изображения
Этот коммит: background-image+always-on gradient fallback (нет broken-icon/500 при пустых данных), tier-fallback cover_image в SQL, hero layered CSS background с кандидатами имён, ASCII-якоря для верификации.

## I10 S1 schema migration (следующий ход, безопасно)
 Точные имена колонок берутся из dump B2/B3 (не вслепую). Порядок: правка packages/db/src/schema/index.ts -> drizzle-kit generate (пишет SQL, НЕ применяет) -> ревью SQL -> только затем migrate/push на Neon. Колонки в shop_products: price_rub numeric, currency default RUB, delivery_type, max_per_user_per_day. Новые таблицы: shop_orders, shop_payments, shop_promo_codes, shop_delivery_log (FK server_id->servers.id, buyer_user_id->users.id, product_id->shop_products.id).
## I10 S2 API (после S1)
 Роуты /api/v1.1/shop/[serverId]/products (GET), /order (POST, zod orderCreateSchema, серверный resolveTotal, сток/лимит), robokassa webhook (HMAC fail-closed, идемпотентность по InvId, сверка Sum). Owner CRUD только свои серверы.
## I2c mass-max ON CONFLICT fix (блокер живого онлайна)
 Причина: дубликаты (address,port) внутри одного batch -> "cannot affect row a second time". Фикс по dump B1: дедуп по финальному (address,port) ПЕРЕД формировением vals + chunk 200. Отдельный ход, не смешивать с UI.
## I9-media политика (анти-регрессия)
 При любом rewrite страницы: (1) НЕ удалять cover_image/logo/banner из SQL-селекта; (2) изображения только через bgStyle (CSS background-image + always-on градиент) - без <img>/onError в server-components; (3) tier-fallback для опциональных колонок; (4) верификация только ASCII-паттернами (steamstatic/hero-survival/data-*), не кириллицей в curl.

## I11 /servers button/route regression
 Проверка: GET /servers = 200; HTML содержит data-catalog-state и data-servers-page; навигация содержит href="/servers". Если 404/500 - восстанавливать resilient app/servers/page.tsx (loadCatalog + ServersClient). Если 200, но клик не работает - искать hydration/JS ошибку в Vercel runtime logs и в ServersClient (TanStack Table / Framer Motion). Правило: при rewrite главной/каталога не удалять loadCatalog/ServersClient и не менять маршрут /servers без проверки.

## I10 S2a shop products endpoint
 Добавлен read-only GET /api/v1.1/shop/[serverId]/products с tier-fallback по колонкам shop_products. Наружу не отдаётся rcon_command. Далее S2b: owner CRUD, S2c: order + Robokassa HMAC webhook, S2d: delivery worker + промокоды.