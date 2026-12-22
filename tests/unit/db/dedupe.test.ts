import { describe, it, expect } from 'vitest';
import { dedupeByAddressPort, chunk } from '../../../src/lib/db/dedupe';
describe('dedupeByAddressPort', () => {
  it('removes duplicates by normalized address and port', () => {
    const input = [
      { address: 'Example.COM', port: 23023, updatedAt: 1 },
      { address: 'example.com', port: 23023, updatedAt: 2 },
      { address: 'other.net', port: 23023, updatedAt: 3 },
      { address: 'other.net', port: 23024, updatedAt: 4 },
    ];
    const output = dedupeByAddressPort(input);
    expect(output).toHaveLength(3);
    expect(output.some((item) => item.address === 'example.com' && item.updatedAt === 2)).toBe(true);
  });
});
describe('chunk', () => {
  it('splits arrays into chunks', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});
