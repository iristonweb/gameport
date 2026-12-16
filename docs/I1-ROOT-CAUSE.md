# GAMEPORT I1 Root Cause Report

Generated: 2026-12-16 17:52:00 +03:00

## Confirmed root causes

- Catalog route only delegated to loadCatalog, so previous normalize import did not affect returned rows.
- Encoding module contained BOM/corrupted literal regex instead of ASCII Unicode escapes.
- Blog page had redundant inline sanitize-html and BOM-sensitive import.
- Proxy security headers were applied only to narrow matcher.
- ESLint root config used FlatCompat and crashed under ESLint 9.

## Applied fixes

- Created src/lib/text/encoding.ts with ASCII Unicode escapes.
- Created src/lib/text/normalize.ts.
- Created src/lib/text/catalog-normalize.ts.
- Replaced root lib/text modules with reexports to src/lib/text.
- Rewrote proxy.ts with report-only CSP and broad matcher.
- Patched app/blog/[slug]/page.tsx to remove inline sanitize-html and BOM.
- Patched app/api/v1.1/server/catalog/route.ts to normalize rows through normalizeCatalogRows(rows).
- Added regression tests for encoding and dedupe.
- Kept temporary ESLint flat config and ran autofix.

## Quality gates

- patch exit: 0
- rollback: False
- typecheck exit: 0
- lint exit: 0
- build exit: 0

## Remaining architecture risks

- Steam WebAPI GetServerList can return Forbidden without valid key and must not be core monitoring source.
- A2S polling must run outside Vercel in separate poller service.
- mass-max has inline dedupe/chunk, but staging-table upsert is still safer for large batches.
- ESLint is temporarily unblocked; full Next.js flat config should be restored after dependency cleanup.
- CSP is report-only until external resource inventory is complete.

