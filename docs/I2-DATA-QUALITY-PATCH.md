# GAMEPORT I2 Data Quality Patch Report

Generated: 2026-12-16 17:58:23 +03:00

## Evidence from uploaded catalog output

- API still returned Latin-1/CP1252 mojibake such as `Ð`, `Ñ`, `â€`, `ï¿½`.
- API still returned box-drawing/control artifacts.
- Several rows had impossible `players > maxPlayers`, e.g. CS 1.6 `86/32`.
- Several rows had inconsistent `online` versus players/status.
- Several `mode` values were numeric IP-like strings, e.g. `1701681511`.

## Root cause

Mojibake is not only a response-layer bug. It is stored/corrupted data plus unsafe ingestion mapping. Read-time normalization alone is insufficient.

## Implemented solution

- Added multi-decoder text repair in `src/lib/text/encoding.ts`.
- Added `normalizeTags`, `normalizeNullable`, placeholder/IP-like cleanup.
- Added `src/lib/data/server-quality.ts` with safe player/max/ping/rating/online derivation.
- Added `src/lib/catalog-sanitize.ts` for read-time API safety.
- Rewrote `/api/v1.1/server/catalog` to sanitize rows and set `cache-control: no-store`.
- Patched `scripts/mass-max.ts` for write-time normalization and impossible-player capping.
- Added `scripts/db/repair-server-text.ts` for one-time DB repair, dry-run by default.
- Added unit tests for encoding and server quality.
- Ensured temporary ESLint flat config is connected.

## Quality gates

- rolled back: 
- typecheck exit: 2
- lint exit: 0
- test exit: 1
- build exit: 1

## Next mandatory operation

Run DB repair dry-run:

```powershell
pnpm tsx scripts/db/repair-server-text.ts
```

If examples are correct, apply on staging/Neon branch first:

```powershell
='1'
pnpm tsx scripts/db/repair-server-text.ts --apply
```

## Remaining architecture risk

- Steam WebAPI can return Forbidden and must not be core monitoring source.
- A2S polling must run outside Vercel.
- Rating must be recalculated after data repair.
- Fake-online heuristics must use history, not only current A2S/Steam snapshot.
