# GAMEPORT - Handoff / State of Play
- Updated: 2026-12-14
- Workdir: C:\projects\GAMEPORT
- Repo: github.com/iristonweb/gameport.git
- Prod (current): https://gameport-brown.vercel.app
- DB: Neon / PostgreSQL via Drizzle. Expected host (for matching only, NEVER paste full URL with credentials into any chat): ep-hidden-darkness-atal7utx-pooler.c-9.us-east-1.aws.neon.tech
- Last confirmed prod push in this handoff lineage: mobile structural patch (viewport-fit, drawer, iOS-safe forms, PWA manifest, SVG icons).
> READ THIS FILE FIRST IN ANY NEW CHAT. Do not re-derive facts that are already recorded here. If a fact is missing, dump it read-only before editing anything.
---
## 0. How to use this file in a NEW chat
1. Paste the starter prompt from section 9, with one PHASE filled in.
2. The agent must FIRST run the read-only verification commands (section 8.0) and report diffs vs this file.
3. The agent must NOT push unless typecheck AND build are clean (section 4).
4. One chat = one phase. If the task touches auth + payment + monitoring + design + devops at once, STOP and split.
### Switch to a NEW chat when ANY of these is true
- The task changes more than ~5-7 files, OR changes DB schema, OR changes auth/session, OR changes payment, OR changes API contracts.
- The chat already contains 1-2 large logs (pnpm build / typecheck / Vercel logs / multi-hundred-line file dumps).
- The agent starts guessing prop names, column names, or function signatures instead of dumping them.
- A secret would need to be typed (password, DATABASE_URL with creds, session signing secret, payment keys, RCON password, HMAC key, SMTP password). Secrets go via env / Read-Host -AsSecureString, never into chat.
- You are moving to a different phase in section 8.
### Stay in the SAME chat when
- A single-file hotfix, one string replacement, one HTTP-code check, or a clarification about work already done in this chat.
---
## 1. Identity & stack (locked)
- Next.js App Router (Vercel target), TypeScript strict, Tailwind CSS, shadcn/ui, Framer Motion, TanStack Query & Table, Recharts, cmdk.
- Data: Drizzle ORM + PostgreSQL/Neon. (Migration discipline: see phase H1 - currently drizzle-kit push was used; must move to generate+migrate.)
- Game/infra: gamedig (A2S), RCON via safe proxy, steam://connect deep links.
- Auth: custom Steam OpenID (primary, mandatory for game/server actions) + local email/username/password (portal fallback only). JWT-in-cookie session (jose). Zod on every API boundary. Rate limiting + HMAC on API/webhooks.
- NO templates, NO stubs, NO mock/demo data in production UI. Either real data or an honest empty state.
---
## 2. VERIFIED facts (green - trust these, do not redo)
- Local auth API is live on prod and reads the local_accounts schema: POST /api/v1.1/auth/login returns 401 INVALID_CREDENTIALS for a bogus identity (not 404, not 500). Therefore the table exists in the DB the prod connects to.
- Admin binding is in the DB (verified by read-only script, passwordHash never selected):
  - local_accounts.username = iristonweb, email = iristonweb@mail.ru
  - linked users.id = steam:76561199160535017, steamId = 76561199160535017, role = admin, email = iristonweb@mail.ru
  - No duplicate account was created.
- React error #441 root cause is FIXED IN CODE and deployed:
  - #441 = "An error occurred in the Server Components render." Our trigger: a Server Component passed a non-serializable React component as a prop to a Client Component (e.g. icon={Wallet} / icon={Trophy} into StatCard).
  - Fix pattern now in prod: Client components accept ONLY serializable props (StatCard takes iconName: string, mapped internally to a lucide icon). Server-only wrappers (src/components/dashboard/Card.tsx: SectionCard, EmptyState) MAY take LucideIcon components because they render on the server. billing/projects/tickets were repointed to Card.tsx; billing uses iconName="wallet".
  - Prod /login probe confirms new code is served: name="identity" present, data-gp-local-auth marker present, viewport-fit=cover present, min-h-[44px] present, aria-controls="mobile-menu" present; legacy marker "Вход через VK" absent.
- Mobile structural patch deployed and smoke-green:
  - app/layout.tsx exports viewport { width: device-width, initialScale: 1, viewportFit: cover, themeColor: #0A0A0B }.
  - SiteHeader.tsx is a client component with a full-screen mobile drawer: Escape close, overlay click close, body scroll lock, close-on-route-change, aria-expanded/aria-controls/aria-label, 44px+ targets.
  - DashboardNav.tsx is a client component taking serializable NavItem[] (href/label/iconName), with active-state highlighting; used by app/dashboard/layout.tsx (desktop sidebar + mobile horizontal scroll, scrollbar hidden via .gp-hide-scrollbar).
  - LocalAuthForm.tsx is iOS-zoom-safe: text-base, min-h-[44px], w-full buttons, autoCapitalize=none, autoCorrect=off, spellCheck=false, autocomplete username/email/current-password/new-password, errors in an aria-live-style block.
  - PWA: public/manifest.webmanifest + public/icons/icon-192.svg + icon-512.svg exist and prod returns 200 with content-type image/svg+xml. globals.css carries markers GAMEPORT-MOBILE-HARDENING-v1 and GAMEPORT-MOBILE-NAV-v1.
- Smoke baseline (no session): / -> 200, /login -> 200, /servers -> 200, /games -> 200, /dashboard -> 307, /dashboard/profile -> 307, /admin -> 307, /manifest.webmanifest -> 200.
---
## 3. UNVERIFIED / PENDING (yellow - DO THESE FIRST, in order)
- P0-1 Manual admin login: open /login, sign in as iristonweb (+ the admin password), confirm /dashboard renders with NO error boundary, role badge ADMIN, steamId 76561199160535017 visible, and /dashboard/billing, /dashboard/projects, /dashboard/tickets also render. This is the only test that distinguishes "table exists" from "the iristonweb row exists in the SAME DB prod uses". If it fails with INVALID_CREDENTIALS on a correct password -> prod DB != local binding DB -> re-bind via scripts/grant-admin-local.mjs against the prod DATABASE_URL (paste the URL into env yourself, never into chat). NEW CHAT only if a server-render digest must be debugged.
- P0-2 Rotate the admin password NOW in /dashboard/profile. The password appeared earlier in chat = compromised channel. Hash is salt+scrypt, but rotation is mandatory. Do NOT type the new password into any chat. NO new chat (browser action).
- P0-3 Real-Steam gate on game APIs (Block G) is COMMITTED in c6ef098; prod deployment and smoke must still be verified. Required end-state: anonymous -> 401 UNAUTHORIZED; local session (steamId starts with local:) -> 403 STEAM_BINDING_REQUIRED; only real SteamID64 (^7656119\d{10}$) allowed. Routes that must call requireRealSteam(): /api/v1/server/vote, /api/v1/premium/autovote, /api/v1.1/server/boost, /api/v1.1/server/claim/start, /api/v1.1/server/claim/check, /api/v1.1/server/claims. Side effect to accept: anonymous IP voting is DISABLED (games require Steam). NEW CHAT: yes (auth/API, large logs).
- P0-4 Frontend binding interceptor: map API errors in UI - 401 -> redirect /login?next=...; 403 STEAM_BINDING_REQUIRED -> modal/banner "Привязать Steam" -> /dashboard/profile. Vote/Boost/Claim/AutoDonate/RCON buttons for unbound local accounts must be consciously locked with explanation, not silently failing. NEW CHAT: yes (UI + API contract).
- P1-5 Production DB host match: confirm Vercel DATABASE_URL host equals the Neon host above. If different, all "verified" binding facts apply only to the local DB, and P0-1/P0-3 must be redone against prod. (Manual check in Vercel UI; do not paste the URL into chat.)
---
## 4. HARD engineering rules (non-negotiable - each was earned by a failure)
1. Server -> Client props must be SERIALIZABLE. Never pass a React component (icon={X}), function, or class instance from a Server Component into a Client Component. Use string keys (iconName) mapped inside the client, or keep the wrapper as a Server Component. Violation = React #441 in production.
2. Before editing any shared component, DUMP its actual prop names from the consuming files. Do not guess subtitle vs sub, description vs text, heading vs title. (A guessed-prop rewrite broke typecheck and blocked a push once.)
3. PowerShell: paths containing brackets ([id], [resource]) MUST use -LiteralPath; otherwise they are treated as wildcards and edits silently miss. Long interactive here-strings can corrupt the terminal - keep blocks short, prefer read-only dumps first, and split if/else into two standalone if statements under PowerShell 5.1.
4. Order of operations: read-only audit -> exact patch -> pnpm typecheck -> pnpm build (with VERCEL=1) -> git commit -> git push -> smoke. NEVER push on a red typecheck/build.
5. Commits must be SEPARATE per concern. Do not git add -A when unrelated work is dirty in the tree; stage exact paths. (Mixing a broken component rewrite with an auth fix produced a red CI and a stuck prod once.)
6. No secrets in chat or logs: passwords, full DATABASE_URL, session signing secret, payment keys, RCON passwords, HMAC keys, SMTP passwords. Use env vars or Read-Host -AsSecureString; never echo the value.
7. No templates/stubs/demo data in prod UI. If a feature has no real backend yet, show an honest empty state, not fabricated numbers/graphs. "Live data every 5 minutes" must be backed by a real poller before it is claimed.
8. Exclude .archive/** (replit-legacy / riftbase) from every audit and grep. It contains a LIGHT-theme shadcn CSS (Manrope/Oswald/DM Mono, hsl tokens) that pollutes CSS scans and is NOT part of the app. Next does not build it, but it confuses tooling and reviewers.
9. drizzle-kit push is for local iteration only. Production schema changes go through generate + migrate + reviewed PR (phase H1).
10. Every owner/claim/RCON/donate endpoint must be IDOR-safe: authorize by the authenticated user's real steamId/owner relation, never by a client-supplied userId/serverId alone.
---
## 5. Design tokens & the OPEN palette decision
Brief (original): хвойный сланец #0D1110, изумруд #10B981, янтарь #F59E0B.
Current prod reality: slate #0A0A0B / panels #121214 / #17171A, PRIMARY accent orange #FF6A00, emerald #10B981, amber #F59E0B, lime label #C9F24D, muted #9AA3AF, dim #6B7268, text #F2F1EA / #C7CDD6.
DECISION REQUIRED in the design-system phase (do NOT mass-replace colors before deciding - high regression risk). Recommended resolution: keep orange #FF6A00 as the single CTA/primary accent (it is already wired across header/login/dashboard and reads as "survival signal"), formalize emerald #10B981 = online/ok, amber #F59E0B = warning/PRO, lime #C9F24D = label/eyebrow, and align the darkest surface to the brief's #0D1110 vs current #0A0A0B as a token choice. Until decided, introduce CSS variables and migrate components to tokens incrementally; never hardcode new hex in fresh components.
Existing custom utility classes in app/globals.css to reuse, not redefine: .label (uppercase eyebrow), .marquee, .shine, plus GAMEPORT-MOBILE-HARDENING-v1 and GAMEPORT-MOBILE-NAV-v1 blocks (.gp-hide-scrollbar, .gp-drawer, .gp-safe-top/bottom).
Typography (locked, via next/font): Inter (--font-sans), Oswald (--font-display, weights 500/600/700), JetBrains Mono (--font-mono), all latin+cyrillic, display=swap.
---
## 6. Codebase map - REAL signatures (cache; do not re-dump unless changed)
Auth / session
- src/lib/auth/session.ts: type SessionUser { id: string; steamId: string; name: string; avatar: string | null; isPro: boolean }. Functions: createSessionToken(user), verifySessionToken(token) (rejects if !payload.sub || !payload.steamId), setSessionCookie(user), clearSessionCookie(), getSessionUser().
- src/lib/auth/guard.ts (contract to enforce in P0-3): isRealSteamId(steamId?) -> /^7656119\d{10}$/ and not starting with local:; requireRealSteam() -> { ok:true, user } | { ok:false, response } where response is 401 UNAUTHORIZED (no session) or 403 STEAM_BINDING_REQUIRED { error, message, bindUrl:"/dashboard/profile" }.
- local: marker is intentionally handled ONLY in the auth layer: app/api/auth/steam/callback/route.ts (detects local session for binding, dedupes by steamId, returns steam_already_bound on conflict), app/api/v1.1/auth/login/route.ts (session steamId = user.steamId ?? "local:"+user.id), app/api/v1.1/auth/register/route.ts (userId = "local:"+randomUUID()). Game APIs must NOT accept local:.
Claims / ownership
- src/lib/claims.ts: createClaim(serverId, userId) -> { challenge, claimId }; getPendingClaim(serverId, userId); isOwnerOfServer(userId, serverId) -> boolean; verifyChallenge(serverId, userId) -> boolean; listClaimsByUser(userId).
Premium / subscriptions
- src/lib/premium.ts: productId(tier, period); priceFor(tier, period); parsePlan(plan) -> { tier, period } | null; getActivePremium(userId); applyPremiumFromPayment(paymentId).
Boosts / notify
- src/lib/boosts.ts: activateBooster(userId, serverId) -> { ok, error?, endsAt? }.
- src/lib/notify.ts: notify(message).
- src/lib/security/rate-limit.ts: rateLimit(key, limit, windowMs) -> boolean; sha256(input).
- src/lib/http/origin.ts: getRequestOrigin(req).
- src/lib/admin.ts: contains bootstrap SteamID(s); regex-extractable as 7656119\d{10} (currently 76561199160535017).
DB access pattern (monorepo): import { db } from "<rel>/packages/db/src/client"; import { <tables> } from "<rel>/packages/db/src/schema"; tables seen: users, localAccounts, servers, serverVotes, serverClaims. users columns seen: id, steamId, name, image, email, role, isPro, premiumTier, premiumExpiresAt, bonusVotes, boosters, autoVote. localAccounts columns: userId, email, username, passwordHash.
Routes gated by requireRealSteam in c6ef098 (verify via smoke): app/api/v1/premium/autovote/route.ts, app/api/v1/server/vote/route.ts, app/api/v1.1/server/boost/route.ts, app/api/v1.1/server/claim/check/route.ts, app/api/v1.1/server/claim/start/route.ts, app/api/v1.1/server/claims/route.ts.
Pages present (app router): / , /games , /servers , /giveaways , /wipes , /blog , /projects , /tools , /promocodes , /offer , /terms , /privacy , /rules , /login , /docs/api , /docs/widgets , /docs/plugins , /dashboard (+ /profile, /projects, /shop, /billing, /subscriptions, /tickets, /premium, /claim, /referrals, /analytics, /add-server), /admin. Error boundaries: app/error.tsx, app/global-error.tsx, app/not-found.tsx (dark survival styling, digest shown).
Components present: layout/SiteHeader.tsx (in use, dark), layout/Header.tsx (LEGACY shadcn/Dialog light-theme - NOT used by root layout; cleanup candidate), layout/SiteFooter.tsx, auth/LoginButton.tsx (client; accepts next/label/className; builds /api/auth/steam/login?next=...), auth/LocalAuthForm.tsx (client), dashboard/StatCard.tsx (client, iconName), dashboard/Card.tsx (server, SectionCard/EmptyState with sub/text), dashboard/DashboardNav.tsx (client, NavItem[]), dashboard/Avatar.tsx (ring: none|pro|vip|admin), dashboard/AdminNavLink.tsx, cmdk/CommandMenu.tsx, ui/dialog.tsx, ui/command.tsx (shadcn). PWA: components/PwaRegister.tsx, components/PwaInstallPrompt.tsx; public/sw.js.
Config / assets: next.config.ts has images.remotePatterns including images.unsplash.com (external host - see debt). public/: hero-survival.png, hero.jpg, logo.jpg, icon.svg, sw.js, icons/icon-192.svg, icons/icon-512.svg, manifest.webmanifest. middleware.ts matcher = ["/dashboard/:path*"] ONLY.
---
## 7. Known debt / stubs / legacy (remove or justify - "no stubs" rule)
- app/dashboard/projects/page.tsx contains a DEMO array (Awaited<ReturnType<typeof getProjects>>) - a stub. Replace with real getProjects(userId) + honest empty state. (P1, data audit.)
- Two header components exist (SiteHeader in use vs legacy Header.tsx with shadcn Dialog/light theme). Delete or repurpose Header.tsx; ensure nothing imports the light-theme one in dark pages.
- .archive/replit-legacy/** (riftbase light-theme CSS, mockup-sandbox) is dead weight that pollutes greps/CSS audits. Exclude from tooling; consider moving out of the build-visible tree or adding to a scripts-ignore list.
- next.config.ts allows images.unsplash.com. For a premium brand and a tight CSP, plan to self-host hero/OG/game art; keep unsplash only as a transitional remotePattern.
- middleware.ts guards ONLY /dashboard/:path*. /admin/* and /api/* are NOT covered by middleware; they rely on per-route getSessionUser/requireRealSteam/resolveAdmin. VERIFY every /admin page and every mutating /api route self-authorizes server-side (IDOR risk). The observed /admin -> 307 without session suggests the page self-redirects, but this must be audited route-by-route, not assumed.
- public/sw.js exists; must be audited to NEVER cache /api/auth/*, /api/v1.1/auth/*, /dashboard/*, /admin/* (network-first for API, cache-first only for static). A bad SW can pin users to a stale deploy or break login.
- drizzle-kit push used so far; no reviewed migration history. Move to generate+migrate before adding columns (subscriptions/orders/payments/etc.).
- Palette divergence (section 5) unresolved; tokens not yet centralized.
---
## 8. Phase backlog (Pri = priority; "New chat?" = open a fresh chat for this phase)
### 8.0 Read-only verification the agent must run FIRST in any new chat
- git log -1 --oneline ; git status --porcelain (report, do not auto-clean unrelated dirt)
- pnpm typecheck (expect clean on main)
- curl smoke: / , /login , /servers , /games , /dashboard , /manifest.webmanifest , /icons/icon-192.svg ; POST /api/v1.1/auth/login with a bogus identity (expect 401)
- Confirm the handoff's VERIFIED section still holds; if a "verified" fact regressed, STOP and diagnose before building.
| Phase | Scope | Pri | New chat? | First concrete action |
|---|---|---|---|---|
| A | Auth hardening: password reset/recovery tokens, email verification (optional gate for sensitive ops), session cookie/CSRF/rotation audit, admin 2FA/TOTP + recovery codes | P0-P1 | YES | Dump users/localAccounts schema; design password_reset_tokens (tokenHash, expiresAt, usedAt, ipHash, userAgentHash); rate-limit forgot/reset |
| B | Game-API Steam gate + central policies + persistent rate limiter + audit_events log | P0-P1 | YES | Land P0-3 (requireRealSteam on the 6 routes); then src/lib/api/policies.ts (requireAuth/requireRealSteam/requirePremium/requireOwnerOrAdmin/requireAdmin/requireHmac/requireRateLimit); move rate-limit to Redis/Neon atomic |
| C | Monitoring pipeline: schema audit, gamedig A2S poller, server_snapshots history (hot 7-30d / cold 90d / aggregates 1y), uptime/incidents, real wipes/restart events, steam://connect + QR, public read API v1.1 | P0-P1 | YES | DUMP packages/db/src/schema first; then poller + snapshots table; NO fake online until poller runs |
| D | Owner: real projects (kill DEMO), honest claim verification (hostname/desc/RCON/DNS/webhook, anti-hijack, transfer/approval), safe RCON proxy (allowlist + templates + 2FA + audit, never expose password), owner analytics (Recharts + TanStack Table + CSV), owner dashboard tabs | P1-P2 | YES (RCON in its OWN chat) | Remove projects DEMO; harden createClaim/verifyChallenge; design server_rcon_credentials + rcon_commands + rcon_audit allowlist |
| E | Monetization: PRO entitlement (subscriptions/plans/events, grace/trial/manual-grant aware), billing (orders/payments/refunds/wallet/invoices, idempotency, webhook signature verify, replay protect), auto-donate fulfillment (queue + retry + DLQ + refund-on-fail), promo codes (limits/anti-abuse), giveaways (verifiable draw + audit) | P1-P2 | YES (payments in its OWN chat; never mix with monitoring) | Define order lifecycle + provider webhook verification; entitlement via getActivePremium not a bare isPro flag |
| F | Portal/content: audit ALL pages for stubs (DEMO/mock/lorem/coming soon/TODO/placeholder), premium survival homepage with REAL live data, games catalog from DB with slugs, server list + server page (history/map/rules/vote/boost/donate/wipes/QR/widget), Steam-overlay/showcases as embed widget + API first, blog engine (DB or MDX), utilities (raid calc, server check, steam-connect gen, steamid conv, wipe timer, safe rcon builder, widget gen), docs (OpenAPI 3.1 + curl + errors + rate limits + HMAC + webhooks), tickets (statuses/priority/attachments/internal notes/SLA/queue) | P1-P2 | YES per cluster | grep for stub markers across app/**; replace with real data or honest empty state |
| G | API v1.1 contract + HMAC (timestamp+nonce+body, ±5min window, replay cache, per-server secret, key rotation) + api_keys/scopes/usage + OpenAPI + generated TS client | P1-P2 | YES | Freeze v1.1 as primary; v1 maintain-only; design HMAC header set X-GP-Timestamp/Nonce/Signature/Key-Id |
| H | DevOps: migrations instead of push, Vercel env hygiene (secrets only in env, preview/prod split, rotation), custom domain (gameport.* instead of *.vercel.app - easier to allow-list in network profiles), vercel.json/next headers (CSP, HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy), edge/ISR caching for public only, Sentry with digest correlation, uptime alerts, CI (typecheck+lint+build+tests+migration dry-run+PR gate), backups/DR with a tested restore drill | P1 | YES | Add generate+migrate flow; attach Sentry; define public vs private cache policy; plan domain DNS |
| I | Mobile/PWA polish + QA: real-device matrix (Android Chrome/Firefox/Samsung; iOS Safari/Chrome; Win Chrome/Edge/Firefox/touch), PNG + apple-touch-icon for iOS install, SW audit (no auth/api/dashboard/admin cache), optional mobile bottom-nav in cabinet, tables->cards on phone, prefers-reduced-motion + a11y (focus trap in drawer, aria-live errors, contrast, keyboard) | P1-P2 | YES | Generate PNG icons + apple-touch-icon link; audit sw.js; device matrix pass |
| J | UI/UX premium: resolve palette decision (section 5), centralize tokens, unify shadcn dark-survival theme (no light/default leakage), meaningful Framer Motion (drawer/cards/live-pulse/vote-success/skeletons) gated by reduced-motion, cmdk over REAL data | P1-P2 | YES | Tokenize colors; delete/repair legacy Header.tsx; wire cmdk to servers/games/docs |
| K | Data quality / anti-fraud: vote integrity (account age, ban check if available, device fingerprint hash, velocity, datacenter-IP scoring, owner self-vote block, review queue), donate fraud (chargeback/stolen/promo-abuse/multi-account/rapid-refund holds), honest freshness (last-snapshot timestamp + source status + "temporarily unavailable" fallback) | P1 | YES | Add freshness metadata to snapshots; design fraud hold states before fulfillment |
| L | SEO/share: per-page metadata + canonical + OG + Twitter + robots, dynamic OG images (next/og) for servers/blog, sitemap.xml + robots.txt (exclude dashboard/admin/api) | P2 | YES | Add generateMetadata per route; build OG image route |
| M | Tests: unit (password hash/verify, SteamID validation, premium logic, vote budget, promo validation, claim challenge, HMAC sig, rate-limit keys), integration (register/login, local-without-Steam -> 403 on game APIs, real-Steam pass, vote daily limit, boost owner/premium, claim flow, promo redeem, webhook HMAC), E2E Playwright (mobile login, drawer, dashboard render, profile bind UI, server filters, ticket create, admin login) on Chromium/WebKit/Firefox + mobile viewport | P1-P2 | YES | Stand up Vitest + Playwright; cover the P0-3 gate contract first |
| N | Release checklist (section 10) | P0 before launch | YES | Run the checklist as a gate, not afterthought |
---
## 9. Copy-paste starter prompts (fill ONE phase)
Generic bootstrap (paste at the top of a new chat, then append the phase line):
ROLE: Principal Fullstack Architect + UI/UX Designer + GameDev DevOps + AppSec Engineer.
WORKDIR: C:\projects\GAMEPORT | REPO: github.com/iristonweb/gameport.git | PROD: https://gameport-brown.vercel.app
FIRST: read docs/HANDOFF-GAMEPORT.md. Run the section 8.0 read-only verification and report any drift from the VERIFIED section BEFORE touching code. Obey the HARD RULES (section 4): serializable server->client props only; dump real prop/column/signature names before editing; -LiteralPath for bracket paths; typecheck->build->push; separate commits per concern; no secrets in chat; no stubs/demo data; exclude .archive from audits. Do not push unless typecheck AND build are clean.
PHASE (this chat): <one of A..N - paste the matching row's Scope + First concrete action>
Per-phase one-liners to append after the bootstrap:
- A: "Implement password reset/recovery + session/cookie/CSRF audit + admin 2FA. Dump users/localAccounts schema first. No secrets in chat."
- B: "Land requireRealSteam() on the 6 game routes, then central policies + persistent rate limiter + audit_events. Smoke: anonymous=401, local=403 STEAM_BINDING_REQUIRED, real-Steam=allowed. Accept that anonymous IP voting is disabled."
- C: "Audit DB schema, then build gamedig A2S poller + server_snapshots history + uptime/incidents + real wipes + steam://connect/QR + public read API v1.1. No fake online before the poller runs."
- D: "Kill the projects DEMO stub; harden claim verification (anti-hijack, transfer/approval); design safe RCON proxy (allowlist+templates+2FA+audit, never expose password); owner analytics on Recharts+TanStack+CSV. RCON gets its own follow-up chat if scope grows."
- E: "PRO entitlement via getActivePremium (not bare isPro); billing order lifecycle + webhook signature verify + idempotency; auto-donate fulfillment queue+retry+DLQ+refund-on-fail; promo + giveaway with verifiable draw. Payments in a dedicated chat; never mix with monitoring."
- F: "grep app/** for DEMO/mock/lorem/coming soon/TODO/placeholder and replace with real data or honest empty state; then homepage/games/server-list/server-page/widget/blog/tools/docs/tickets per the phase row."
- G: "Freeze v1.1 as primary; implement HMAC (timestamp+nonce+body, ±5min, replay cache, per-server secret, rotation) + api_keys/scopes/usage + OpenAPI 3.1 + generated TS client."
- H: "Move push->generate+migrate; Vercel env hygiene; custom domain DNS/SSL; security headers + public-only edge/ISR cache; Sentry with digest correlation; uptime alerts; CI gates; tested backup/restore drill."
- I: "PNG + apple-touch-icon for iOS install; audit sw.js (never cache auth/api/dashboard/admin); device matrix QA; optional cabinet bottom-nav; tables->cards on phone; reduced-motion + a11y."
- J: "Resolve the palette decision (orange primary vs brief amber) WITHOUT mass color replacement; centralize tokens; unify shadcn dark-survival; delete/repair legacy Header.tsx; meaningful motion gated by reduced-motion; cmdk over real data."
- K: "Add snapshot freshness metadata; vote integrity signals + review queue; donate fraud holds before fulfillment; honest 'temporarily unavailable' fallback."
- L: "Per-route generateMetadata + canonical + OG/Twitter + robots; dynamic OG via next/og; sitemap excluding dashboard/admin/api."
- M: "Vitest unit + API integration (cover the B gate contract first) + Playwright E2E on Chromium/WebKit/Firefox + mobile viewport."
- N: "Execute the section 10 checklist as a release gate."
---
## 10. Release checklist (gate, not afterthought)
Security
- [ ] admin password rotated (was leaked in chat); new value never in chat/logs
- [ ] no secrets in repo (.env* ignored); session signing secret rotated; HMAC keys issued & rotatable
- [ ] cookies HttpOnly + Secure + SameSite; logout truly ends session; password change invalidates old sessions
- [ ] persistent rate limiter on auth + vote + boost + claim + api
- [ ] requireRealSteam on ALL game/server mutating routes; local: rejected with 403
- [ ] IDOR audit: owner/claim/RCON/donate authorize by authenticated real steamId/owner relation, not client ids
- [ ] middleware gap closed: every /admin page + mutating /api self-authorizes (middleware only covers /dashboard)
- [ ] payment webhook signature verified + replay protected + idempotent (no double fulfillment)
- [ ] RCON allowlist only; password never returned to client; dangerous commands need confirm + 2FA + audit
- [ ] admin 2FA enforced for RCON / impersonation / refund / steam-bind override / promo create / giveaway draw
- [ ] audit_events covers vote/autovote/boost/claim/donate/rcon/admin-edit/steam-bind/unbind/password-reset/promo/giveaway
- [ ] security headers (CSP/HSTS/X-Content-Type-Options/X-Frame-Options/Referrer-Policy/Permissions-Policy)
Data / honesty
- [ ] zero DEMO/mock/lorem/placeholder/coming-soon in prod UI
- [ ] gamedig poller running; server_snapshots real; last-snapshot timestamp + source status shown
- [ ] uptime/incidents/wipes real; no fabricated graphs
- [ ] votes/orders/payments real; fraud holds wired before fulfillment
- [ ] schema changes via reviewed migrations, not push
UX / devices
- [ ] desktop OK; Android OK; iOS OK (no auto-zoom, notch safe-area, install works); Windows touch OK
- [ ] mobile drawer + cabinet nav + forms + tables/cards verified on real devices
- [ ] PWA install (PNG + apple-touch-icon + manifest) verified; SW does not cache auth/api/dashboard/admin
- [ ] Steam bind flow OK; local fallback OK; 403 STEAM_BINDING_REQUIRED surfaced as a clear "Привязать Steam" UI
- [ ] error boundaries render (no raw #441); reduced-motion respected; a11y (focus trap, aria-live, contrast, keyboard)
Ops
- [ ] custom domain live (prod on own domain; *.vercel.app as technical/staging); www redirect; SSL
- [ ] staging/prod env separated; CI green gate on main; no force push
- [ ] Sentry attached (frontend + server components + API) with release tags + digest correlation
- [ ] uptime alerts on /, /login, /servers, read API, manifest
- [ ] backups + a TESTED restore drill; rollback plan written
Docs
- [ ] API v1.1 documented (OpenAPI + curl + errors + rate limits + HMAC + webhooks)
- [ ] owner guide + widget guide + plugin/overlay guide
- [ ] rules / privacy / terms / offer pages real, not stubs
- [ ] support/tickets workflow operational
---
## 11. Security & privacy notes
- The admin password that appeared earlier in chat is COMPROMISED as a transmission channel. Rotate it; never reproduce it in any chat, log, commit, or this file. Only salt+scrypt hashes are stored.
- iristonweb@mail.ru is the account handle (needed for binding/identification), not a secret; the password is never stored anywhere in plaintext or in this doc.
- SteamID64 76561199160535017 is a public identifier, safe to record.
- The Neon host is recorded for DB-match verification only. NEVER paste a full DATABASE_URL (with user:pass) into chat, logs, or commits.
- Network reality: a blank steamcommunity.com/openid/login page is an OUTBOUND/Valve reachability issue in the user's network profile (bypass/block for Discord/YouTube often also cuts Valve), NOT a portal bug - our redirect (return_to -> our callback) is correct and the callback never even runs in that case. Mitigation = local fallback login (shipped) + bind Steam later in /dashboard/profile + custom domain/CDN (phase H). Steam remains primary and mandatory for game/server actions.
---
## 12. Immediate next actions (this week, in order)
1. (browser, no chat) P0-1 manual admin login -> confirm /dashboard + billing/projects/tickets render with no error boundary.
2. (browser, no chat) P0-2 rotate admin password in /dashboard/profile.
3. (THIS/NEW chat, phase B) P0-3 verify deployed real-Steam gate on the 6 routes + smoke 401/403/allow.
4. (NEW chat, phase P0-4) frontend binding interceptor (401->login, 403->"Привязать Steam" modal).
5. (NEW chat, phase C/D start) P1 schema audit + remove the projects DEMO stub + confirm prod DB host match.
After 1-5 are green, proceed through phases A..N one chat at a time, running section 8.0 verification at the top of each.