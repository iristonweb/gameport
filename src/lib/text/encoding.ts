import * as iconv from 'iconv-lite';
const CONTROL_GLOBAL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
const ZERO_WIDTH_GLOBAL = /[\u200B-\u200D\uFEFF]/g;
const REPLACEMENT_GLOBAL = /\uFFFD/g;
const CYRILLIC_GLOBAL = /[\u0400-\u04FF\u0500-\u052F]/g;
const LATIN_GLOBAL = /[A-Za-z]/g;
const CJK_GLOBAL = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/g;
const MOJIBAKE_MARKERS_GLOBAL = /[\u0080-\u009F\u00C2\u00C3\u00D0\u00D1\u00E2\u20AC\uFFFD\u2500-\u257F]/g;
const CYRILLIC_TEST = /[\u0400-\u04FF\u0500-\u052F]/;
const MOJIBAKE_TEST = /[\u0080-\u009F\u00C2\u00C3\u00D0\u00D1\u00E2\u20AC\uFFFD\u2500-\u257F]/;
const LATIN1_ONLY = /^[\x00-\xFF]*$/;
const OPTIONAL_PLACEHOLDERS = new Set([
  '-',
  '--',
  '\u2013',
  '\u2014',
  'null',
  'undefined',
  'none',
  'n/a',
  'na',
]);
function count(value: string, regex: RegExp): number {
  regex.lastIndex = 0;
  return (value.match(regex) || []).length;
}
function sanitizeVisible(value: unknown, maxLength = 160): string {
  return String(value ?? '')
    .replace(CONTROL_GLOBAL, ' ')
    .replace(ZERO_WIDTH_GLOBAL, '')
    .replace(REPLACEMENT_GLOBAL, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}
function scoreCandidate(raw: string, clean: string): number {
  if (!clean) {
    return raw ? -100 : 0;
  }
  const cyr = count(clean, CYRILLIC_GLOBAL);
  const latin = count(clean, LATIN_GLOBAL);
  const cjk = count(clean, CJK_GLOBAL);
  const replacement = count(raw, REPLACEMENT_GLOBAL);
  const control = count(raw, CONTROL_GLOBAL);
  const markers = count(clean, MOJIBAKE_MARKERS_GLOBAL);
  let score = 20;
  score += cyr * 12;
  score += latin * 3;
  score += cjk * 8;
  score -= replacement * 5000;
  score -= control * 2000;
  score -= markers * 500;
  if (cyr > 0) score += 80;
  if (cjk > 0) score += 50;
  if (clean.length > 160) score -= 5;
  return score;
}
function isLatin1Only(value: string): boolean {
  return LATIN1_ONLY.test(value);
}
function tryLatin1ToUtf8(value: string): string | null {
  if (!isLatin1Only(value)) return null;
  try {
    return Buffer.from(value, 'latin1').toString('utf8');
  } catch {
    return null;
  }
}
function tryEncodeDecode(value: string, encoding: string): string | null {
  try {
    return iconv.encode(value, encoding).toString('utf8');
  } catch {
    return null;
  }
}
function tryDecodeBuffer(buf: Buffer, encoding: string): string | null {
  try {
    return iconv.decode(buf, encoding);
  } catch {
    return null;
  }
}
function bestCandidate(candidates: Array<string | null>): string {
  let best = '';
  let bestScore = -Infinity;
  for (const candidate of candidates) {
    if (candidate == null) continue;
    const clean = sanitizeVisible(candidate, 500);
    const score = scoreCandidate(candidate, clean);
    if (score > bestScore) {
      best = clean;
      bestScore = score;
    }
  }
  return best;
}
function repairOnce(value: string): string {
  const candidates: Array<string | null> = [value];
  const latin1Utf8 = tryLatin1ToUtf8(value);
  if (latin1Utf8) candidates.push(latin1Utf8);
  const encodings = ['win1252', 'win1251', 'cp866', 'koi8-r'];
  for (const encoding of encodings) {
    const decoded = tryEncodeDecode(value, encoding);
    if (decoded) candidates.push(decoded);
  }
  return bestCandidate(candidates);
}
export function repairMojibake(input: string): string {
  let current = String(input ?? '');
  for (let i = 0; i < 3; i++) {
    const next = repairOnce(current);
    if (!next || next === current) break;
    const currentScore = scoreCandidate(current, sanitizeVisible(current, 500));
    const nextScore = scoreCandidate(next, sanitizeVisible(next, 500));
    if (nextScore <= currentScore) break;
    current = next;
  }
  return current;
}
export function decodeBufferPossibleEncodings(buf: Buffer): string {
  const candidates: Array<string | null> = [
    buf.toString('utf8'),
    tryDecodeBuffer(buf, 'win1251'),
    tryDecodeBuffer(buf, 'cp866'),
    tryDecodeBuffer(buf, 'koi8-r'),
    tryDecodeBuffer(buf, 'win1252'),
  ];
  return bestCandidate(candidates);
}
export function decodeBufferPossibleCp1251(buf: Buffer): string {
  return decodeBufferPossibleEncodings(buf);
}
export function hasCyrillic(value: string): boolean {
  return CYRILLIC_TEST.test(value);
}
export function hasMojibakeSigns(value: string): boolean {
  return MOJIBAKE_TEST.test(value);
}
export function hasReplacementChar(value: string): boolean {
  return value.includes('\uFFFD');
}
export function sanitizeText(value: string, maxLength = 160): string {
  return sanitizeVisible(value, maxLength);
}
function isOptionalPlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  if (OPTIONAL_PLACEHOLDERS.has(lower)) return true;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value)) return true;
  if (/^\d{8,10}$/.test(value)) return true;
  return false;
}
export function normalizeText(input: unknown, maxLength = 160): string {
  if (input == null) return '';
  const raw = Buffer.isBuffer(input)
    ? decodeBufferPossibleEncodings(input)
    : repairMojibake(String(input));
  return sanitizeVisible(raw, maxLength);
}
export function normalizeNullable(input: unknown, maxLength = 160): string | null {
  const value = normalizeText(input, maxLength);
  if (!value || isOptionalPlaceholder(value)) {
    return null;
  }
  return value;
}
export function normalizeTags(value: unknown, max = 8): string[] {
  let items: unknown[] = [];
  if (Array.isArray(value)) {
    items = value;
  } else if (typeof value === 'string') {
    items = value.split(',');
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const tag = normalizeText(item, 64);
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
    if (result.length >= max) break;
  }
  return result;
}