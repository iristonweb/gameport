import assert from 'node:assert/strict';
function normalizeAddress(address) {
  return String(address || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '');
}
function serverKey(item) {
  return `${normalizeAddress(item.address)}:${item.port}`;
}
function toTime(value) {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}
function dedupeByAddressPort(items) {
  const map = new Map();
  for (const item of items) {
    const key = serverKey(item);
    const existing = map.get(key);
    if (!existing || toTime(item.updatedAt) >= toTime(existing.updatedAt)) {
      map.set(key, item);
    }
  }
  return Array.from(map.values());
}
const input = [
  { address: 'Example.COM', port: 23023, updatedAt: 1 },
  { address: 'example.com', port: 23023, updatedAt: 2 },
  { address: 'other.net', port: 23023, updatedAt: 3 },
  { address: 'other.net', port: 23024, updatedAt: 4 },
];
const output = dedupeByAddressPort(input);
assert.equal(output.length, 3);
assert.ok(output.some((item) => item.address === 'example.com' && item.updatedAt === 2));
assert.ok(output.some((item) => item.address === 'other.net' && item.port === 23023));
assert.ok(output.some((item) => item.address === 'other.net' && item.port === 23024));
console.log('dedupe check OK');