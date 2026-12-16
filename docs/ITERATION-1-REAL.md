# GAMEPORT Iteration 1 - Real Fixes

Generated: 2026-12-16 23:21:16 +03:00

## Scale discovery
servers table exceeds 10050 rows; the catalog API exposes only 500. Row-by-row paging was the cause of the previous watchdog timeout, not network blocking. TCP probe succeeded in 1632ms, HTTP in 593ms. Forensics now aggregates in SQL.

## Fixed
- promo/apply: atomic guard+increment in one UPDATE removes the maxUses race; Zod validation; rate limit 10/min per identity; legacy error codes and response shape preserved.
- admin/upload: extension derived from MIME allowlist, never from file.name; svg/html/js rejected; kind sanitized; size enforced; rate limit 30/min.
- admin/servers: filters combined with and(); total counted with the same filters; safeParse returns 400 instead of throwing 500; DELETE id validated as uuid; rate limit on mutations.
- upload policy extracted to src/lib/security/upload-policy.ts with unit tests.

## Gates
- all green: True
- typecheck: 0 lint: 0 test: 0 build: 0
- forensics exit: 

## Still open (needs source before patching)
- rconPassword stored as plaintext in admin/servers; RCON_ENCRYPTION_KEY exists but no crypto module verified.
- admin/[resource] uses `detail as any` and swallows audit errors in catch {}.
- Source-level mojibake in server/apikeys warning string and other routes.
- 66 `any` usages across the codebase violate the strict-TS requirement.
- 14 remaining flagged routes without rate limit or Zod.
