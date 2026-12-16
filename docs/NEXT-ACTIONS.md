# GAMEPORT Next Actions

Generated: 2026-12-16T14:31:14.449Z

- [ ] Set package.json engines.node to "20.x".
- [ ] Ensure vercel.json contains functions["app/api/**/*.ts"] with memory and maxDuration.
- [ ] Replace unsafe dangerouslySetInnerHTML with SanitizedHtml in: .archive/replit-legacy/artifacts/mockup-sandbox/src/components/ui/chart.tsx, .archive/replit-legacy/artifacts/riftbase/src/components/ui/chart.tsx, app/blog/[slug]/page.tsx, scripts/codemod/fix-blog-xss.mjs, scripts/diagnose-gameport.mjs.
- [ ] Patch blog pages to use SanitizedHtml: app/blog/[slug]/page.tsx.
- [ ] Patch scripts/mass-max.ts to deduplicate by address/port before upsert and use chunked or staging-table writes.
- [ ] Patch /api/v1.1/server/catalog to normalize name/map/mode/tags before returning JSON.
- [ ] Review risky matches: eval, new Function, child_process, RCON, raw SQL. Keep only justified and audited uses.
- [ ] Run pnpm typecheck, pnpm lint, pnpm build and fix errors before starting premium UI iteration.
- [ ] After diagnostics, commit docs/DIAGNOSTICS.md, docs/NEXT-ACTIONS.md, docs/QUALITY-GATES.md as the factual baseline.

## Evidence
- docs/DIAGNOSTICS.md
- docs/QUALITY-GATES.md
- scripts/diagnose-gameport.mjs
