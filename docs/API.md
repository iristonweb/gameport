# GAMEPORT - API v1.1 (контракт, актуально на 1378d60)

Auth: session JWT (cookie) для me/*; Steam OpenID login/callback; local auth login/register. Admin: role/ADMIN_STEAM_ID/ADMIN_EMAILS. Rate-limit: Upstash per-IP/per-user. HMAC: webhooks/robokassa + worker.

## server
GET /api/v1.1/server/status?addr|id; GET /catalog; POST /add; GET /mine; GET /claims; POST /claim/start|check; POST /media (banner/logo); GET /badge; POST /boost; GET /boosts; GET|POST /apikeys.

## shop / wallet
GET /shop/products; POST /shop/checkout (fiat); GET /shop/payments; GET /shop/credits/products; POST /shop/credits/checkout (credits); GET /wallet; POST /webhooks/robokassa (HMAC).

## me / social / pro
GET /me; POST /me/avatar|email|password; GET /me/social/bonus/status; POST /me/social/bonus/check; GET /me/social/discord/start; POST /pro/subscribe; POST /promo/apply; GET /referrals/me.

## games / misc
GET /games; GET /deploy (marker); GET /health; cron/daily-refresh (CRON_SECRET).

## v1 (legacy, мигрировать в v1.1)
server/vote; premium/autovote(+run); premium/me; giveaways/[id]/enter; tickets; server/[id]/reviews; me/role.
