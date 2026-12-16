# GAMEPORT Risk Register v1.0
| ID | Risk | Severity | Likelihood | Impact | Status | Mitigation | Owner | Target iteration |
|----|------|----------|------------|--------|--------|------------|-------|------------------|
| P0-1 | Server name/map mojibake due to CP1251/UTF-8 mismatch | Critical | High | Catalog looks broken, trust loss | Open | Central normalizer, UTF-8 storage, encoding tests | Fullstack / Data | I1 |
| P0-2 | Upsert batch contains duplicate `(address, port)` causing PostgreSQL conflict error | Critical | High | Import/poller fails | Open | Deduplicate, chunking, staging table upsert | Fullstack / DB | I1 |
| P0-3 | Blog uses `dangerouslySetInnerHTML` without proven sanitization | Critical | Medium | XSS, account/portal compromise | Open | MDX pipeline or strict sanitize-html, CSP | AppSec / Fullstack | I1 |
| P0-4 | Local Node version may not match Vercel supported runtime | High | Medium | Build/runtime drift | Open | Pin Node 20/22, `.nvmrc`, package engines, Vercel settings | DevOps | I1 |
| P0-5 | Steam WebAPI Forbidden if key missing/invalid | High | Medium | Enrichment failures | Open | Do not depend on Steam WebAPI for core catalog; use gamedig + cache | Fullstack | I3 |
| P0-6 | Vercel used as primary A2S poller | Critical | High | Unreliable monitoring, timeouts, cold starts | Open | Separate poller service on Fly/Railway/VPS/Docker | DevOps / GameDev | I3 |
| P1-1 | Vote inflation / fake online | High | High | Rating manipulation | Open | Daily limits, fraud score, history anomaly detection, HMAC events | AppSec / Product | I12 |
| P1-2 | Payment webhook forgery or replay | Critical | Medium | Financial loss | Open | HMAC verification, raw body check, idempotency keys | AppSec / Billing | I14 |
| P1-3 | RCON credentials stored insecurely | Critical | Medium | Server compromise | Open | Encrypt at rest, scoped access, audit, no client exposure | AppSec | I14/I19 |
| P1-4 | SSRF via external logo/banner/website URLs | High | Medium | Internal network probing | Open | URL validation, allow-list/proxy, IP blocking | AppSec | I23 |
| P2-1 | UI template feeling reduces premium positioning | Medium | High | Weak brand vs competitors | Open | Custom design system, survival visual language | UI/UX | I5 |
| P2-2 | Large server table renders slowly | High | Medium | Bad UX on 500+ servers | Open | TanStack Table virtualization, cursor pagination, server sorting | Frontend | I8 |## I1 Final Correction
- P0-2 mass-max duplicate upsert: existing `scripts/mass-max.ts` already performs inline deduplication by `host:port` and chunked writes by 200. Previous automated detector produced a false negative because it searched only for helper names `dedupeByAddressPort` / `chunk(`.
- P0-3 blog XSS: `app/blog/[slug]/page.tsx` now renders through `SanitizedHtml`; redundant inline `sanitize-html` usage is removed where patch succeeded.
- Next.js 16 proxy: existing `proxy.ts` is preserved and augmented with security headers where patch succeeded.
- ESLint: temporary flat config `eslint.config.gameport-temp.cjs` is introduced to unblock CI. Full Next.js lint rules must be restored in I2/I3 after dependency graph cleanup.