export type DedupeKey = {
  address: string;
  port: number;
  updatedAt?: Date | string | number;
};
export function normalizeAddress(address: string): string {
  return String(address || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '');
}
export function serverKey(item: DedupeKey): string {
  return `${normalizeAddress(item.address)}:${item.port}`;
}
function toTime(value?: Date | string | number): number {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}
export function dedupeByAddressPort<T extends DedupeKey>(items: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of items) {
    const key = serverKey(item);
    const existing = map.get(key);
    if (!existing || toTime(item.updatedAt) >= toTime(existing.updatedAt)) {
      map.set(key, item);
    }
  }
  return Array.from(map.values());
}
export function chunk<T>(items: T[], size = 200): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}