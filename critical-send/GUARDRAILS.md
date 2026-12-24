# GUARDRAILS PRELIMINARY CHECK

## app/api/v1.1/webhooks/robokassa/route.ts
- MISSING: Robokassa SignatureValue check
- MISSING: crypto hash / safe compare
- OK: amount validation
- MISSING: InvId / order reference
- MISSING: idempotency
- MISSING: server-side price/product source

## src/lib/payments/robokassa.ts
- OK: Robokassa SignatureValue check
- OK: crypto hash / safe compare
- OK: amount validation
- OK: InvId / order reference
- MISSING: idempotency
- OK: server-side price/product source

## app/api/v1.1/shop/payments/route.ts
- MISSING: Robokassa SignatureValue check
- MISSING: crypto hash / safe compare
- MISSING: amount validation
- MISSING: InvId / order reference
- MISSING: idempotency
- MISSING: server-side price/product source

## app/api/v1.1/shop/checkout/route.ts
- MISSING: Robokassa SignatureValue check
- MISSING: crypto hash / safe compare
- MISSING: amount validation
- MISSING: InvId / order reference
- MISSING: idempotency
- OK: server-side price/product source

## src/lib/rcon-compat.ts
- MISSING: RCON allowlist / dangerous block
- MISSING: RCON audit log
- OK: RCON timeout
- OK: RCON rate limit

## src/lib/rcon.ts
- MISSING: RCON allowlist / dangerous block
- MISSING: RCON audit log
- OK: RCON timeout
- MISSING: RCON rate limit

## app/api/cron/retry-delivery/route.ts
- OK: cron authorization
- MISSING: retry idempotency / queue control

## app/api/auth/steam/callback/route.ts
- MISSING: server session check
- MISSING: role / scope check
- MISSING: auth rate limit

## app/api/auth/steam/login/route.ts
- MISSING: server session check
- MISSING: role / scope check
- MISSING: auth rate limit

## src/lib/auth/steam.ts
- MISSING: server session check
- MISSING: role / scope check
- MISSING: auth rate limit

## src/lib/auth/session-server.ts
- MISSING: server session check
- MISSING: role / scope check
- MISSING: auth rate limit

## src/lib/auth/session.ts
- MISSING: server session check
- MISSING: role / scope check
- MISSING: auth rate limit

## src/lib/auth/guard.ts
- OK: server session check
- MISSING: role / scope check
- MISSING: auth rate limit

## src/lib/admin-auth.ts
- OK: admin role guard
- OK: server session check
- OK: role / scope check
- MISSING: auth rate limit

## app/api/diag/session/route.ts
- OK: diag authorization
- OK: server session check
- OK: role / scope check
- MISSING: auth rate limit

## app/api/admin/[resource]/route.ts
- OK: admin role guard
- WARN: Math.random detected

## app/api/admin/audit/route.ts
- MISSING: admin role guard

## app/api/admin/export/route.ts
- MISSING: admin role guard

## app/api/admin/notify-test/route.ts
- MISSING: admin role guard

## app/api/admin/server-quick/route.ts
- MISSING: admin role guard

## app/api/admin/servers/route.ts
- OK: admin role guard

## app/api/admin/settings/route.ts
- MISSING: admin role guard

## app/api/admin/subscriptions/route.ts
- OK: admin role guard

## app/api/admin/upload/route.ts
- OK: admin role guard

## app/api/v1.1/promo/apply/route.ts
- OK: promo atomic usage
- OK: promo limits/expiry

## app/api/v1/giveaways/[id]/enter/route.ts
- OK: giveaway duplicate entry guard
- MISSING: giveaway transaction
- OK: avoid Math.random for winner

## app/api/v1.1/shop/credits/checkout/route.ts
- MISSING: Robokassa SignatureValue check
- MISSING: crypto hash / safe compare
- MISSING: amount validation
- OK: InvId / order reference
- MISSING: idempotency
- OK: server-side price/product source

## app/api/auth/discord/callback/route.ts
- MISSING: server session check
- MISSING: role / scope check
- MISSING: auth rate limit

## app/api/auth/logout/route.ts
- MISSING: server session check
- MISSING: role / scope check
- MISSING: auth rate limit

## app/api/auth/telegram/callback/route.ts
- OK: server session check
- MISSING: role / scope check
- MISSING: auth rate limit

## app/api/v1.1/auth/login/route.ts
- MISSING: server session check
- MISSING: role / scope check
- OK: auth rate limit

## app/api/v1.1/auth/register/route.ts
- MISSING: server session check
- OK: role / scope check
- OK: auth rate limit

## src/lib/auth/password.ts
- MISSING: server session check
- MISSING: role / scope check
- MISSING: auth rate limit

## src/lib/security/oauth-env.ts
- MISSING: server session check
- MISSING: role / scope check
- MISSING: auth rate limit

## app/api/cron/daily-refresh/route.ts
- OK: cron authorization
- MISSING: retry idempotency / queue control

## app/api/cron/poll-servers/route.ts
- OK: cron authorization
- OK: retry idempotency / queue control

## app/api/cron/refresh-cache/route.ts
- OK: cron authorization
- OK: retry idempotency / queue control

## app/api/diag/db/route.ts
- OK: diag authorization

## app/api/v1.1/diag/a2s/route.ts
- OK: diag authorization

## src/lib/admin.ts
- OK: admin role guard

## src/lib/payments/index.ts
- MISSING: Robokassa SignatureValue check
- MISSING: crypto hash / safe compare
- MISSING: amount validation
- MISSING: InvId / order reference
- MISSING: idempotency
- MISSING: server-side price/product source

## src/lib/payments/types.ts
- MISSING: Robokassa SignatureValue check
- MISSING: crypto hash / safe compare
- OK: amount validation
- MISSING: InvId / order reference
- MISSING: idempotency
- OK: server-side price/product source

## src/lib/steam-refresh.ts
- MISSING: server session check
- MISSING: role / scope check
- MISSING: auth rate limit

