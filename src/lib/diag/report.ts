export function describeError(error: unknown): string {
  const parts: string[] = [];
  let cur: unknown = error;
  let depth = 0;
  while (cur != null && depth < 6) {
    if (cur instanceof Error) {
      parts.push(cur.name + ": " + cur.message);
      const extra = cur as unknown as Record<string, unknown>;
      for (const k of ["code", "detail", "hint", "severity", "routine", "errno", "syscall", "address", "port"]) {
        const v = extra[k];
        if (typeof v === "string" || typeof v === "number") parts.push("  " + k + "=" + String(v));
      }
      cur = (cur as { cause?: unknown }).cause;
    } else {
      parts.push(String(cur));
      break;
    }
    depth += 1;
  }
  return parts.join("\n");
}
export function rowsOf(result: unknown): Record<string, unknown>[] {
  if (Array.isArray(result)) return result as Record<string, unknown>[];
  if (result && typeof result === "object" && "rows" in result) {
    const r = (result as { rows?: unknown }).rows;
    if (Array.isArray(r)) return r as Record<string, unknown>[];
  }
  return [];
}
export function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
export function str(v: unknown): string {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}