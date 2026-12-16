import { describe, it, expect } from 'vitest';
import {
  normalizeText,
  normalizeNullable,
  normalizeTags,
  repairMojibake,
} from '../../../src/lib/text/normalize';
describe('text normalization', () => {
  it('replaces control characters with spaces and collapses whitespace', () => {
    expect(normalizeText('a\u0000b  c')).toBe('a b c');
  });
  it('repairs UTF-8 bytes incorrectly represented as Latin-1', () => {
    const broken = '\u00D0\u00A2\u00D0\u00B5\u00D1\u0081\u00D1\u0082';
    const expected = '\u0422\u0435\u0441\u0442';
    expect(normalizeText(broken)).toBe(expected);
  });
  it('keeps readable ASCII server names', () => {
    expect(normalizeText('Russia|SPB CSDM DUST2')).toBe('Russia|SPB CSDM DUST2');
  });
  it('keeps emoji', () => {
    const rocket = String.fromCodePoint(0x1F680);
    expect(normalizeText('Test ' + rocket)).toBe('Test ' + rocket);
  });
  it('keeps CJK server names', () => {
    const cjk = '\u4E2D\u6587\u670D\u52A1\u5668';
    expect(normalizeText(cjk)).toBe(cjk);
  });
  it('repairMojibake returns string for box-drawing artifacts', () => {
    const broken = '\u2568\u0432\u2561\u2562';
    expect(typeof repairMojibake(broken)).toBe('string');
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