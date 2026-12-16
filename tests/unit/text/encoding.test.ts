import { describe, it, expect } from 'vitest';
import { normalizeText, normalizeNullable } from '../../../src/lib/text/normalize';
describe('normalizeText', () => {
  it('removes control characters and collapses whitespace', () => {
    expect(normalizeText('a\u0000b  c')).toBe('a b c');
  });
  it('keeps emoji represented by escape sequence', () => {
    expect(normalizeText('Test \u{1F680}')).toBe('Test \u{1F680}');
  });
  it('truncates to max length', () => {
    expect(normalizeText('x'.repeat(200), 10)).toHaveLength(10);
  });
  it('normalizeNullable returns null for blank values', () => {
    expect(normalizeNullable('   ')).toBeNull();
  });
});
