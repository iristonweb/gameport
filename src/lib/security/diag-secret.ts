export function diagExpectedSecret(env: Partial<NodeJS.ProcessEnv>): string {
  const gp = (env.GP_DIAG_SECRET ?? "").trim();
  if (gp) return gp;
  return (env.DIAG_SECRET ?? "").trim();
}
