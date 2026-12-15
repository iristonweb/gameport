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
