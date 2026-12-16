# GAMEPORT - Продажа игровых товаров владельцами серверов (design v1, fiat)
## Цель
Владелец сервера выставляет внутриигровые товары (VIP, ресурсы, киты, разбан,
слоты) за РЕАЛЬНЫЕ деньги. Игрок покупает на витрине сервера, оплата уходит в
Robokassa, после статуса paid система выдаёт товар RCON-шаблоном с подстановкой
SteamID. GAMEPORT берёт комиссию. Кредитный магазин (credits_shop) остаётся
отдельным low-tier каналом; этот документ описывает fiat-надстройку поверх той
же модели товаров и RCON-выдачи.
## Сущности (расширение существующих)
- shop_products (уже есть для кредитов): добавить price_rub (numeric), currency
  ('RUB'), delivery_type ('rcon'|'manual'|'none'), rcon_template, stock, is_active,
  category, max_per_user_per_day.
- shop_orders: id, server_id, buyer_user_id, buyer_steam_id, product_id, qty,
  unit_price_rub, total_rub, status ('pending'|'paid'|'delivered'|'failed'|'refunded'),
  promo_code_id, robokassa_invoice_id, created_at, paid_at, delivered_at.
- shop_payments: id, order_id, provider ('robokassa'), amount_rub, external_id,
  signature_ok (bool), raw_payload, created_at. (HMAC-подпись проверяется до записи paid.)
- shop_promo_codes: id, server_id, code, kind ('percent'|'fixed'|'free_item'),
  value, max_uses, used, valid_until, is_active.
- shop_delivery_log: id, order_id, rcon_command, rcon_result, executed_at, ok.
## Потоки
1. Витрина игрока: GET /api/v1.1/shop/[serverId]/products -> активные товары с
   ценой в руб, наличием стока, бейджем категории. Страница /shop/[serverId].
2. Заказ: POST /api/v1.1/shop/[serverId]/order {productId, qty, steamId?, promoCode?}
   -> резолв цены (промо), проверка стока и лимита/день, создание shop_orders
   status=pending, возврат robokassa invoice URL (с HMAC-подписью параметров).
3. Оплата: Robokassa Success URL -> webhook проверяет HMAC (MerchantID:Sum:InvId:
   secretWord1), сверяет Sum с order.total_rub, ставит paid, пишет shop_payments.
   Fail URL -> status=failed. Повторные/поддельные вызовы идемпотентны по InvId.
4. Выдача: после paid -> worker берёт rcon_template, подставляет {steamId},
   шлёт через RCON-модуль (или очередь), пишет shop_delivery_log, ставит
   delivered; при ошибке RCON -> failed + алерт владельцу, сток возвращается.
5. Комиссия: GAMEPORT fee % от total_rub фиксируется в order; payout владельцу
   ежемесячно (отчет в биллинге).
## Безопасность (AppSec)
- Все мутирующие роуты: Auth.js session + rate limiter + Zod.
- Владелец может CRUD только свои серверы (resolveOwner по server.projects/user).
- Webhook: fail-closed, HMAC обязателен, сверка суммы, идемпотентность по InvId,
  no trust to client-supplied price (цена всегда пересчитывается на сервере).
- RCON-шаблон: whitelist команд per game (запрет опасных типа stop/shutdown),
  параметризация SteamID (regex ^7\d{16}$), экранирование.
- Промокоды: однократные/лимитные, серверный резолв скидки, анти-брутфорс.
## Монетизация-связка с рейтингом (I8)
Покупка товара = сигнал спроса на сервер; часть выручки владельца может
конвертироваться в Boost (см. RATING-ECONOMY.md), замыкая цикл:
голос -> кредиты -> товар -> выручка -> буст -> позиция -> новые игроки.
## Этапы реализации (поэтно, каждый с build-gate)
- S1 schema: миграции shop_orders/shop_payments/shop_promo_codes/shop_delivery_log
  + колонки в shop_products (price_rub, delivery_type). drizzle-kit generate/migrate.
- S2 API: /shop/[serverId]/products, /order, robokassa webhook (HMAC), owner CRUD.
- S3 UI: витрина /shop/[serverId], корзина/чек, dashboard владельца (товары+заказы).
- S4 billing: комиссии, отчет payouts, промокоды в биллинге, уведомления.