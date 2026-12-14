# PLAN: voting logic verification (player-first)
Scope: verify vote economy end-to-end as a PLAYER, never redirect player to owner flows.
Checklist:
1. Anonymous vote -> 401 -> UI redirects to /login?next=/servers/{id} (NOT add-server).
2. Local account without Steam -> 403 STEAM_BINDING_REQUIRED -> UI shows "Привязать Steam" -> /dashboard/profile (NOT add-server).
3. Steam-bound player vote -> 200 { creditsEarned, balance }; credits appear in /dashboard/wallet history.
4. Repeat same server same day -> 409 ALREADY_VOTED_TODAY (server_votes unique user+server+day).
5. Cooldown 12h per server in vote_history vs daily budget (1 + effectiveBonusVotes) - ensure both gates agree and message matches.
6. Daily cap across servers: budget counts per-day total; verify used = max(byUser, byIp) logic does not double-punish shared IP.
7. PRO multiplier: effectiveBonusVotes = base(premium) + social(cap) capped by VOTE_GLOBAL_CAP; verify credits = floor(5 * multiplier).
8. AutoVote cron (premium) grants credits via same executeVote path; idempotent per day.
9. Failed RCON delivery refunds credits exactly once (idempotency key = orderId).
10. Catalog truth: /servers shows ok|empty|error state; error never renders owner CTA as only action; search filters loaded rows.
11. Mobile: vote button >=44px, no horizontal scroll, states readable.
12. Audit: every vote writes vote_history + transactions; no orphan credits.