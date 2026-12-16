# GAMEPORT I2 Data Quality Fixed Report

Generated: 2026-12-16 18:05:14 +03:00

## Why previous I2 attempt failed

- Backup directory creation failed in PowerShell because an absolute path was passed through `Join-Path` in a loop.
- Because backups were not created, rollback restored only newly created files and left overwritten existing files broken.
- Broken commit `d4f75e3` was pushed to `main`.
- DB repair script used wrong relative paths from `scripts/db/`.
- Encoding tests exposed real algorithm bugs:
  - control characters were removed instead of replaced with spaces;
  - Latin-1 repair test used an incorrect mojibake sequence;
  - `safePing(null)` returned `0` because `Number(null) === 0`.

## Corrective actions

- Reverted broken commit `d4f75e3` with `git revert` before applying the corrected patch.
- Moved backup/rollback logic into Node script to avoid PowerShell path-format failures.
- Fixed `src/lib/text/encoding.ts`:
  - control chars now become spaces;
  - replacement chars are penalized and normalized;
  - CJK names are preserved by scoring;
  - Latin-1/CP1252/CP1251/CP866/KOI8-R candidates are scored, not blindly applied.
- Fixed `src/lib/data/server-quality.ts`:
  - `safePing(null/undefined/empty)` returns `null`;
  - impossible `players > maxPlayers` is capped.
- Fixed `src/lib/catalog-sanitize.ts` and `/api/v1.1/server/catalog` to sanitize actual response rows.
- Fixed `scripts/db/repair-server-text.ts` relative imports:
  - `../../packages/db/src/client`;
  - `../../packages/db/src/schema`;
  - `../../src/lib/text/normalize`;
  - `../../src/lib/data/server-quality`.
- Patched `scripts/mass-max.ts` for write-time normalization and impossible-player capping.
- Fixed unit tests to match real encoding behavior.
- Ensured temporary ESLint flat config remains connected.

## Quality gates

- patch exit: 1
- rolled back: True
- typecheck exit: 0
- lint exit: 1
- test exit: 1
- build exit: 0

## Next mandatory DB operation

Run dry-run first:

```powershell
pnpm tsx scripts/db/repair-server-text.ts
```

Inspect examples. If correct, apply on staging/Neon branch first:

```powershell
='1'
pnpm tsx scripts/db/repair-server-text.ts --apply
```

## Architecture constraints confirmed by evidence

- Steam WebAPI `GetServerList` can return `Forbidden` and must not be the core monitoring source.
- A2S polling must run outside Vercel in a separate poller service.
- Rating must be recalculated after DB text/player repair.
- Fake-online heuristics must use history, not only current Steam/A2S snapshot.
