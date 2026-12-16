# GAMEPORT GitHub Backlog v1.0
Use labels:
- `priority:p0`, `priority:p1`, `priority:p2`
- `area:data`, `area:security`, `area:ui`, `area:api`, `area:billing`, `area:monitoring`, `area:devops`
- `iteration:I0` ... `iteration:I24`
## Issues
1. I0: Save canonical plan, audit baseline, risk register.
2. I1: Fix server name/map mojibake with central normalizer.
3. I1: Fix duplicate upsert in mass-max/import pipeline.
4. I1: Replace unsafe blog dangerouslySetInnerHTML with SanitizedHtml or MDX.
5. I1: Add unified API error handler and health endpoint.
6. I1: Pin Node 20/22 and align Vercel runtime.
7. I2: Define Drizzle schema for servers, snapshots, votes, billing, tickets.
8. I2: Add indexes for catalog, rating, history, payments, API keys.
9. I3: Build separate poller service outside Vercel.
10. I3: Implement A2S worker with gamedig.
11. I3: Implement ping/uptime/history persistence.
12. I3: Implement wipe detection and activity score.
13. I4: Implement Steam OpenID auth and RBAC.
14. I5: Build GAMEPORT design system and app shell.
15. I6: Build premium home page with live counters.
16. I7: Build games catalog with URL filters.
17. I8: Build monitoring table with TanStack Table and virtualization.
18. I9: Build server detail page with Recharts history.
19. I10: Build projects/clans module.
20. I11: Build Steam-like showcase widgets.
21. I12: Harden votes/rating anti-fraud.
22. I13: Implement PRO subscriptions.
23. I14: Implement billing, webhooks, auto-donation fulfillment.
24. I15: Stabilize REST API v1.1 and OpenAPI.
25. I16: Implement giveaways with provably fair proof.
26. I17: Implement promo codes.
27. I18: Migrate blog to safe MDX/Markdown pipeline.
28. I19: Build utilities suite.
29. I20: Build public documentation.
30. I21: Build tickets/support.
31. I22: Build admin panel with audit trail.
32. I23: Hardening, observability, performance.
33. I24: Release engineering, CI/CD, rollback, backups.