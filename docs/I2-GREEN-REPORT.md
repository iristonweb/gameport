# GAMEPORT I2 Green Report

Generated: 2026-12-16 18:10:39 +03:00

## Root cause of previous failure

- The previous corrected I2 generator used `String.raw` around TypeScript code containing template literals.
- Inner backticks broke the outer JavaScript template literal.
- Node and ESLint then parsed TypeScript fragment ``id=${row.id}`` as JavaScript and failed.
- Because the generator died before writing state, rollback could not restore a clean baseline.
- Existing tests still exercised the old broken encoding module.

## Implemented fixes

- Removed broken generator `scripts/fix/i2-data-quality-fixed.mjs`.
- Wrote files directly as UTF-8 without BOM.
- Replaced encoding module with multi-decoder scoring:
  - original;
  - latin1 -> utf8;
  - win1252;
  - win1251;
  - cp866;
  - koi8-r;
  - preserves CJK and emoji;
  - replaces control characters with spaces;
  - penalizes replacement char and mojibake markers.
- Added `src/lib/data/server-quality.ts`.
- Added `src/lib/catalog-sanitize.ts`.
- Rewrote `/api/v1.1/server/catalog` to sanitize actual response rows.
- Added `scripts/db/repair-server-text.ts` without template literals.
- Patched `scripts/mass-max.ts` for write-time normalization and impossible-player capping.
- Updated unit tests to match real encoding behavior.

## Quality gates

- all green: True
- typecheck exit: 0
- lint exit: 0
- test exit: 0
- build exit: 0

## Next mandatory DB operation

Run dry-run first:

```powershell
pnpm tsx scripts/db/repair-server-text.ts
```

Inspect examples. If correct, apply on staging/Neon branch first:

```powershell
\='1'
pnpm tsx scripts/db/repair-server-text.ts --apply
```

## Architecture constraints confirmed by evidence

- Steam WebAPI `GetServerList` can return `Forbidden` and must not be the core monitoring source.
- A2S polling must run outside Vercel in a separate poller service.
- Rating must be recalculated after DB text/player repair.
- Fake-online heuristics must use history, not only current Steam/A2S snapshot.
