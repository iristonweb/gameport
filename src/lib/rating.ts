/**
 * GAMEPORT canonical rating. Single source of truth.
 * Mirrored in SQL inside /api/cron/refresh-cache and scripts/recompute-ratings.ts.
 * Public contract: /rating page. Do not change weights without updating that page.
 */
export const RATING_WEIGHTS = {
  fill: 45,
  votes7d: 30,
  uptime7d: 25,
  vipBonus: 8,
  boostBonus: 15,
  bonusCap: 20,
  votesCap: 100,
} as const;
export type RatingInput = {
  players?: number | null;
  maxPlayers?: number | null;
  votes7d?: number | null;
  /** 0..100 share of online probes over 7 days. null/undefined = no probe history. */
  uptime7d?: number | null;
  isVip?: boolean | null;
  boostActive?: boolean | null;
  suspect?: boolean | null;
};
function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
export function computeRating(i: RatingInput): number {
  if (i.suspect) return 0;
  const max = Math.max(1, num(i.maxPlayers));
  const players = Math.max(0, Math.min(max, num(i.players)));
  const fill = players / max;
  const votes = Math.max(0, Math.min(RATING_WEIGHTS.votesCap, num(i.votes7d)));
  const voteScore = (votes / RATING_WEIGHTS.votesCap) * RATING_WEIGHTS.votes7d;
  const up = i.uptime7d == null ? null : Math.max(0, Math.min(100, num(i.uptime7d)));
  const uptimeScore = up == null ? 0 : (up / 100) * RATING_WEIGHTS.uptime7d;
  const bonus = Math.min(
    RATING_WEIGHTS.bonusCap,
    (i.isVip ? RATING_WEIGHTS.vipBonus : 0) + (i.boostActive ? RATING_WEIGHTS.boostBonus : 0)
  );
  const total = fill * RATING_WEIGHTS.fill + voteScore + uptimeScore + bonus;
  return Math.max(0, Math.min(100, Math.round(total)));
}
/** SQL expression list used by both the cron and the backfill script. */
export const RATING_SQL = "WITH snap AS (SELECT server_id, COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status = 'online')::int AS up FROM server_status_snapshots WHERE timestamp > now() - interval '7 days' GROUP BY server_id), v7 AS (SELECT server_id, COUNT(*)::int AS n FROM server_votes WHERE voted_at > now() - interval '7 days' GROUP BY server_id), bst AS (SELECT DISTINCT server_id FROM server_boosts WHERE status = 'active' AND ends_at > now()), scored AS (SELECT s.id, CASE WHEN COALESCE(s.players_suspect,false) THEN 0 ELSE LEAST(100, GREATEST(0, ROUND(45.0 * LEAST(1.0, COALESCE(s.current_players,0)::numeric / GREATEST(1, COALESCE(s.max_players,0))::numeric) + 30.0 * LEAST(COALESCE(v7.n,0), 100)::numeric / 100.0 + 25.0 * CASE WHEN COALESCE(snap.total,0) = 0 THEN 0 ELSE snap.up::numeric / snap.total END + LEAST(20, (CASE WHEN COALESCE(s.is_vip,false) THEN 8 ELSE 0 END) + (CASE WHEN bst.server_id IS NOT NULL THEN 15 ELSE 0 END))))) END AS score FROM servers s LEFT JOIN snap ON snap.server_id = s.id LEFT JOIN v7 ON v7.server_id = s.id LEFT JOIN bst ON bst.server_id = s.id) UPDATE servers s SET activity_score = scored.score FROM scored WHERE s.id = scored.id AND COALESCE(s.activity_score,-1)::int <> scored.score";

/** Deterministic bot-farm detection. Shared by cron/refresh-cache and scripts/db/reflag-suspect.ts. */
export const SUSPECT_SQL = "UPDATE servers s SET players_suspect = ( (COALESCE(s.max_players,0) > 0 AND COALESCE(s.current_players,0)::numeric > s.max_players::numeric * 1.5) OR COALESCE(s.current_players,0) > CASE g.slug WHEN 'cs16' THEN 32 WHEN 'css' THEN 64 WHEN 'cs2' THEN 64 WHEN 'tf2' THEN 33 WHEN 'l4d2' THEN 32 WHEN 'gmod' THEN 128 WHEN 'rust' THEN 2000 WHEN 'dayz' THEN 127 WHEN 'arma3' THEN 200 WHEN 'hll' THEN 100 WHEN 'squad' THEN 100 WHEN 'postscriptum' THEN 100 WHEN 'mordhau' THEN 80 WHEN 'chivalry2' THEN 64 WHEN 'insurgency' THEN 64 WHEN 'nmrih' THEN 16 WHEN 'svencoop' THEN 32 WHEN 'kf2' THEN 32 WHEN 'ns2' THEN 32 WHEN 'rs2' THEN 64 WHEN 'ro2' THEN 64 WHEN 'blackmesa' THEN 32 WHEN 'drg' THEN 8 WHEN 'ror2' THEN 16 ELSE 256 END ) FROM games g WHERE g.id = s.game_id AND s.status = 'online'";

/** TS mirror of SUSPECT_SQL. Keep in sync with the SQL above. */
export const SUSPECT_OVERFLOW_RATIO = 1.5;
export const SUSPECT_DEFAULT_CEILING = 256;
export const SUSPECT_CEILINGS: Record<string, number> = {
  cs16: 32, css: 64, cs2: 64,
  tf2: 33, l4d2: 32, gmod: 128,
  rust: 2000, dayz: 127, arma3: 200,
  hll: 100, squad: 100, postscriptum: 100,
  mordhau: 80, chivalry2: 64, insurgency: 64,
  nmrih: 16, svencoop: 32, kf2: 32,
  ns2: 32, rs2: 64, ro2: 64,
  blackmesa: 32, drg: 8, ror2: 16,
};

export function isSuspectOnline(input: {
  slug?: string | null;
  players?: number | null;
  maxPlayers?: number | null;
}): boolean {
  const players = Math.max(0, Math.floor(Number(input.players ?? 0)) || 0);
  const max = Math.max(0, Math.floor(Number(input.maxPlayers ?? 0)) || 0);
  if (max > 0 && players > max * SUSPECT_OVERFLOW_RATIO) return true;
  const ceiling = SUSPECT_CEILINGS[String(input.slug ?? "")] ?? SUSPECT_DEFAULT_CEILING;
  return players > ceiling;
}
