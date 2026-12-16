# GAMEPORT Quality Gates After Corrected I2

Generated: 2026-12-16 18:05:14 +03:00

## typecheck
Exit: 0
```text

> @gameport/web@0.1.0 typecheck C:\projects\GAMEPORT
> tsc --noEmit

```

## lint
Exit: 1
```text

> @gameport/web@0.1.0 lint C:\projects\GAMEPORT
> eslint . --config eslint.config.gameport-temp.cjs


C:\projects\GAMEPORT\scripts\fix\i2-data-quality-fixed.mjs
  474:12  error  Parsing error: Unexpected token id

вњ– 1 problem (1 error, 0 warnings)

вЂ‰ELIFECYCLEвЂ‰ Command failed with exit code 1.
```

## test
Exit: 1
```text

> @gameport/web@0.1.0 test C:\projects\GAMEPORT
> vitest run

node.exe : [33m(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned t
o become the default in a future major version of Vite:
C:\Users\irist\AppData\Roaming\npm\pnpm.ps1:24 Р·РЅР°Рє:5
+     & "node$exe"  "$basedir/node_modules/pnpm/bin/pnpm.cjs" $args
+     ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    + CategoryInfo          : NotSpecified: ([33m(!) Your V...ersion of Vite::String) [], RemoteException
    + FullyQualifiedErrorId : NativeCommandError
 
  - ESM syntax in a file loaded as CommonJS (vitest.config.ts:1:1). Use a `.mjs` extension or set `"type": "module"` in
 the closest package.json
Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.[39m

[1m[30m[46m RUN [49m[39m[22m [36mv5.1.2 [39m[90mC:/projects/GAMEPORT[39m

 [32mвњ“[39m tests/unit/db/dedupe.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 6[2mms[22m[39m
 [31mвќЇ[39m tests/unit/text/encoding.test.ts [2m([22m[2m4 tests[22m[2m | [22m[31m2 failed[39m[2m)[22m[32m 29[2mms[22m[39m
   [31mвќЇ[39m normalizeText [2m(4)[22m
[31m     [31mГ—[31m removes control characters and collapses whitespace[39m[32m 23[2mms[22m[39m
[31m     [31mГ—[31m keeps emoji represented by escape sequence[39m[32m 2[2mms[22m[39m
     [32mвњ“[39m truncates to max length[32m 1[2mms[22m[39m
     [32mвњ“[39m normalizeNullable returns null for blank values[32m 0[2mms[22m[39m
 [32mвњ“[39m tests/premium.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 5[2mms[22m[39m

[31mвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇ[39m[1m[41m Failed Tests 2 [49m[22m[31mвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇ[39m

[41m[1m FAIL [22m[49m tests/unit/text/encoding.test.ts[2m > [22mnormalizeText[2m > [22mremoves control characte
rs and collapses whitespace
[31m[1mAssertionError[22m: expected 'ab c' to be 'a b c' // Object.is equality[39m

Expected: [32m"a[7m [27mb c"[39m
Received: [31m"ab c"[39m

[36m [2mвќЇ[22m tests/unit/text/encoding.test.ts:[2m5:42[22m[39m
    [90m  3|[39m [34mdescribe[39m([32m'normalizeText'[39m[33m,[39m () [33m=>[39m {
    [90m  4|[39m   [34mit[39m([32m'removes control characters and collapses whitespace'[39m[33m,[39m () [33m=>
[39m {
    [90m  5|[39m     [34mexpect[39m([34mnormalizeText[39m([32m'a\u0000b  c'[39m))[33m.[39m[34mtoBe[39m([32
m'a b c'[39m)[33m;[39m
    [90m   |[39m                                          [31m^[39m
    [90m  6|[39m   })[33m;[39m
    [90m  7|[39m   [34mit[39m([32m'keeps emoji represented by escape sequence'[39m[33m,[39m () [33m=>[39m {

[31m[2mвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇ[1/2]вЋЇ[22m[39m

[41m[1m FAIL [22m[49m tests/unit/text/encoding.test.ts[2m > [22mnormalizeText[2m > [22mkeeps emoji represented 
by escape sequence
[31m[1mAssertionError[22m: expected 'Test ??' to be 'Test рџљЂ' // Object.is equality[39m

Expected: [32m"Test [7mрџљЂ[27m"[39m
Received: [31m"Test [7m??[27m"[39m

[36m [2mвќЇ[22m tests/unit/text/encoding.test.ts:[2m8:45[22m[39m
    [90m  6|[39m   })[33m;[39m
    [90m  7|[39m   [34mit[39m([32m'keeps emoji represented by escape sequence'[39m[33m,[39m () [33m=>[39m {
    [90m  8|[39m     [34mexpect[39m([34mnormalizeText[39m([32m'Test \u{1F680}'[39m))[33m.[39m[34mtoBe[39m(
[32m'Test \u{1F680}'[39m)[33m;[39m
    [90m   |[39m                                             [31m^[39m
    [90m  9|[39m   })[33m;[39m
    [90m 10|[39m   [34mit[39m([32m'truncates to max length'[39m[33m,[39m () [33m=>[39m {

[31m[2mвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇвЋЇ[2/2]вЋЇ[22m[39m


[2m Test Files [22m [1m[31m1 failed[39m[22m[2m | [22m[1m[32m2 passed[39m[22m[90m (3)[39m
[2m      Tests [22m [1m[31m2 failed[39m[22m[2m | [22m[1m[32m8 passed[39m[22m[90m (10)[39m
[2m   Start at [22m 18:04:12
[2m   Duration [22m 906ms[2m (import 79%, transform 14%, tests 5%, worker 3%)[22m

вЂ‰ELIFECYCLEвЂ‰ Test failed. See above for more details.
```

## build
Exit: 0
```text

> @gameport/web@0.1.0 build C:\projects\GAMEPORT
> next build

в–І Next.js 16.4.6 (Turbopack)
- Environments: .env.local
вњ“ Running next.config.ts took 41ms

  Creating an optimized production build ...
вњ“ Compiled successfully in 3.5s
  Running TypeScript ...
  Finished TypeScript in 6.6s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/71) ...
  Generating static pages using 7 workers (17/71) 
  Generating static pages using 7 workers (35/71) 
  Generating static pages using 7 workers (53/71) 
вњ“ Generating static pages using 7 workers (71/71) in 45s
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

