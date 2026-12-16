# GAMEPORT Quality Gates After I1 Root Cause

Generated: 2026-12-16 17:52:00 +03:00

## typecheck
Exit: 0
```text

> @gameport/web@0.1.0 typecheck C:\projects\GAMEPORT
> tsc --noEmit

```

## lint
Exit: 0
```text

> @gameport/web@0.1.0 lint C:\projects\GAMEPORT
> eslint . --config eslint.config.gameport-temp.cjs

```

## build
Exit: 0
```text

> @gameport/web@0.1.0 build C:\projects\GAMEPORT
> next build

в–І Next.js 16.4.6 (Turbopack)
- Environments: .env.local
вњ“ Running next.config.ts took 44ms

  Creating an optimized production build ...
вњ“ Compiled successfully in 3.8s
  Running TypeScript ...
  Finished TypeScript in 6.8s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/71) ...
  Generating static pages using 7 workers (17/71) 
  Generating static pages using 7 workers (35/71) 
  Generating static pages using 7 workers (53/71) 
вњ“ Generating static pages using 7 workers (71/71) in 46s
  Finalizing page optimization ...

Route (app)
в”Њ Ж’ /
в”њ Ж’ /_not-found
в”њ Ж’ /admin
в”њ Ж’ /admin/servers
в”њ Ж’ /api/admin/[resource]
в”њ Ж’ /api/admin/audit
в”њ Ж’ /api/admin/export
в”њ Ж’ /api/admin/notify-test
в”њ Ж’ /api/admin/servers
в”њ Ж’ /api/admin/settings
в”њ Ж’ /api/admin/subscriptions
в”њ Ж’ /api/admin/upload
в”њ Ж’ /api/auth/discord/callback
в”њ Ж’ /api/auth/logout
в”њ Ж’ /api/auth/steam/callback
в”њ Ж’ /api/auth/steam/login
в”њ Ж’ /api/auth/telegram/callback
в”њ Ж’ /api/cron/daily-refresh
в”њ Ж’ /api/diag/session
в”њ Ж’ /api/health
в”њ Ж’ /api/v1.1/auth/login
в”њ Ж’ /api/v1.1/auth/register
в”њ Ж’ /api/v1.1/deploy
в”њ Ж’ /api/v1.1/games
в”њ Ж’ /api/v1.1/health
в”њ Ж’ /api/v1.1/me
в”њ Ж’ /api/v1.1/me/avatar
в”њ Ж’ /api/v1.1/me/email
в”њ Ж’ /api/v1.1/me/password
в”њ Ж’ /api/v1.1/me/social/bonus/check
в”њ Ж’ /api/v1.1/me/social/bonus/status
в”њ Ж’ /api/v1.1/me/social/discord/start
в”њ Ж’ /api/v1.1/promo/apply
в”њ Ж’ /api/v1.1/referrals/me
в”њ Ж’ /api/v1.1/server/add
в”њ Ж’ /api/v1.1/server/apikeys
в”њ Ж’ /api/v1.1/server/badge
в”њ Ж’ /api/v1.1/server/boost
в”њ Ж’ /api/v1.1/server/boosts
в”њ Ж’ /api/v1.1/server/catalog
в”њ Ж’ /api/v1.1/server/claim/check
в”њ Ж’ /api/v1.1/server/claim/start
в”њ Ж’ /api/v1.1/server/claims
в”њ Ж’ /api/v1.1/server/media
в”њ Ж’ /api/v1.1/server/mine
в”њ Ж’ /api/v1.1/server/status
в”њ Ж’ /api/v1.1/shop/[serverId]/products
в”њ Ж’ /api/v1.1/shop/checkout
в”њ Ж’ /api/v1.1/shop/credits/checkout
в”њ Ж’ /api/v1.1/shop/credits/products
в”њ Ж’ /api/v1.1/shop/payments
в”њ Ж’ /api/v1.1/shop/products
в”њ Ж’ /api/v1.1/wallet
в”њ Ж’ /api/v1.1/webhooks/robokassa
в”њ Ж’ /api/v1/giveaways/[id]/enter
в”њ Ж’ /api/v1/me/role
в”њ Ж’ /api/v1/premium/autovote
в”њ Ж’ /api/v1/premium/autovote/run
в”њ Ж’ /api/v1/premium/me
в”њ Ж’ /api/v1/server/[id]/reviews
в”њ Ж’ /api/v1/server/vote
в”њ Ж’ /api/v1/tickets
в”њ Ж’ /blog
в”њ Ж’ /blog/[slug]
в”њ Ж’ /dashboard
в”њ Ж’ /dashboard/add-server
в”њ Ж’ /dashboard/admin
в”њ Ж’ /dashboard/analytics
в”њ Ж’ /dashboard/billing
в”њ Ж’ /dashboard/claim
в”њ Ж’ /dashboard/credits-shop
в”њ Ж’ /dashboard/premium
в”њ Ж’ /dashboard/profile
в”њ Ж’ /dashboard/projects
в”њ Ж’ /dashboard/referrals
в”њ Ж’ /dashboard/shop
в”њ Ж’ /dashboard/subscriptions
в”њ Ж’ /dashboard/tickets
в”њ Ж’ /dashboard/wallet
в”њ Ж’ /docs/api
в”њ Ж’ /docs/plugins
в”њ Ж’ /docs/widgets
в”њ Ж’ /games
в”њ Ж’ /games/[slug]
в”њ Ж’ /giveaways
в”њ в—‹ /icon.svg
в”њ Ж’ /login
в”њ в—‹ /manifest.webmanifest
в”њ Ж’ /offer
в”њ Ж’ /privacy
в”њ Ж’ /projects
в”њ Ж’ /promocodes
в”њ Ж’ /rating
в”њ в—‹ /robots.txt
в”њ Ж’ /rules
в”њ Ж’ /servers
в”њ Ж’ /servers/[id]
в”њ Ж’ /servers/[id]/credits-shop
в”њ Ж’ /servers/[id]/shop
в”њ в—‹ /sitemap.xml
в”њ Ж’ /terms
в”њ Ж’ /tools
в”” Ж’ /wipes


Ж’ Proxy (Middleware)

в—‹  (Static)   prerendered as static content
Ж’  (Dynamic)  server-rendered on demand

```

