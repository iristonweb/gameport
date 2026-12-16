export type ActivityInput = {
  players: number;
  maxPlayers: number;
  ping?: number | null;
  uptime7d?: number | null;
  votes7d?: number | null;
  lastSeenMinutes?: number | null;
  suspectedFake?: boolean;
};
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
export function calculateActivityScore(input: ActivityInput): number {
  const maxPlayers = Math.max(1, Number(input.maxPlayers) || 1);
  const players = clamp(Number(input.players) || 0, 0, maxPlayers);
  const fillScore = (players / maxPlayers) * 40;
  const uptime = clamp(Number(input.uptime7d ?? 50), 0, 100);
  const uptimeScore = (uptime / 100) * 25;
  const votes = clamp(Number(input.votes7d ?? 0), 0, 500);
  const voteScore = (votes / 500) * 15;
  const lastSeen = clamp(Number(input.lastSeenMinutes ?? 60), 0, 1440);
  const freshnessScore = ((1440 - lastSeen) / 1440) * 10;
  const ping = Number(input.ping ?? 150);
  const pingScore = ping <= 0 ? 0 : clamp((250 - ping) / 250, 0, 1) * 10;
  let score = fillScore + uptimeScore + voteScore + freshnessScore + pingScore;
  if (input.suspectedFake) {
    score *= 0.35;
  }
  return Math.round(clamp(score, 0, 100));
}