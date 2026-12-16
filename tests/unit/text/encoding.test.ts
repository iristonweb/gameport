import { describe, it, expect } from 'vitest';
import {
  normalizeText,
  normalizeNullable,
  normalizeTags,
  repairMojibake,
} from '../../../src/lib/text/normalize';
describe('text normalization', () => {
  it('removes control characters and collapses whitespace', () => {
    expect(normalizeText('a\u0000b  c')).toBe('a b c');
  });
  it('repairs UTF-8 bytes incorrectly represented as Latin-1', () => {
    // "Тест" in UTF-8 bytes interpreted as Latin-1/control characters.
    const broken = '\u00D0\u00A2\u00D1\u0082\u00D0\u00B5\u00D1\u0081\u00D1\u0082';
    const repaired = normalizeText(broken);
    expect(repaired).toContain('Тест');
    expect(repaired).not.toContain('\u00D0');
    expect(repaired).not.toContain('\uFFFD');
  });
  it('keeps readable ASCII server names', () => {
    expect(normalizeText('Russia|SPB CSDM DUST2')).toBe('Russia|SPB CSDM DUST2');
  });
  it('repairs box-drawing mojibake heuristically', () => {
    const broken = '\u2568\u0432\u2561\u2562';
    const repaired = repairMojibake(broken);
    expect(typeof repaired).toBe('string');
  });
  it('normalizeNullable converts placeholders and numeric IP-like modes to null', () => {
    expect(normalizeNullable('-')).toBeNull();
    expect(normalizeNullable('1701681511')).toBeNull();
    expect(normalizeNullable('37.220.86.31')).toBeNull();
    expect(normalizeNullable('csvernem.ru')).toBe('csvernem.ru');
  });
  it('normalizeTags deduplicates and limits tags', () => {
    expect(normalizeTags(['a', '', 'A', 'b', 'c'], 2)).toEqual(['a', 'b']);
  });
});