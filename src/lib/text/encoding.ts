import * as iconv from 'iconv-lite';
const CONTROL_CHARS_GLOBAL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
const CONTROL_CHARS_TEST = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/;
const ZERO_WIDTH_GLOBAL = /[\u200B-\u200D\uFEFF]/g;
const CYRILLIC_GLOBAL = /[\u0400-\u04FF\u0500-\u052F]/g;
const CYRILLIC_TEST = /[\u0400-\u04FF\u0500-\u052F]/;
const LATIN_GLOBAL = /[A-Za-z]/g;
const REPLACEMENT_GLOBAL = /\uFFFD/g;
const SUSPICIOUS_GLOBAL = /[\u00C2\u00C3\u00D0\u00D1\u00E2\u20AC\uFFFD\u2500-\u257F]/g;
const SUSPICIOUS_TEST = /[\u00C2\u00C3\u00D0\u00D1\u00E2\u20AC\uFFFD\u2500-\u257F]/;
const OPTIONAL_PLACEHOLDERS = new Set([
  '-',
  '--',
  '-',
  '-',
  'null',
  'undefined',
  'none',
]);
function countMatches(value: string, regex: RegExp): number {
  regex.lastIndex = 0;
  return (value.match(regex) || []).length;
}
function sanitizeVisible(value: string, maxLength = 160): string {
  return value
    .replace(CONTROL_CHARS_GLOBAL, '')
    .replace(ZERO_WIDTH_GLOBAL, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}
function scoreCandidate(raw: string, clean: string): number {
  const cyr = countMatches(clean, CYRILLIC_GLOBAL);
  const latin = countMatches(clean, LATIN_GLOBAL);
  const replacement = countMatches(raw, REPLACEMENT_GLOBAL);
  const control = countMatches(raw, CONTROL_CHARS_GLOBAL);
  const suspicious = countMatches(clean, SUSPICIOUS_GLOBAL);
  let score = 0;
  score += cyr * 12;
  score += latin * 3;
  score -= replacement * 3000;
  score -= control * 1200;
  score -= suspicious * 450;
  if (clean.length > 0) {
    score += 20;
  }
  if (CYRILLIC_TEST.test(clean)) {
    score += 80;
  }
  if (clean.length > 160) {
    score -= 10;
  }
  return score;
}
function tryDecodeBinaryToUtf8(value: string): string | null {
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
  const latin1Utf8 = tryDecodeBinaryToUtf8(value);
  if (latin1Utf8) candidates.push(latin1Utf8);
  const encodings = [
    'win1252',
    'windows-1252',
    'cp1252',
    'win1251',
    'windows-1251',
    'cp1251',
    'cp866',
    'ibm866',
    'koi8-r',
  ];
  for (const encoding of encodings) {
    const decoded = tryEncodeDecode(value, encoding);
    if (decoded) candidates.push(decoded);
  }
  return bestCandidate(candidates);
}
export function repairMojibake(input: string): string {
  let current = input;
  for (let i = 0; i < 3; i++) {
    const next = repairOnce(current);
    if (next === current) {
      break;
    }
    current = next;
  }
  return current;
}
export function decodeBufferPossibleEncodings(buf: Buffer): string {
  const candidates: Array<string | null> = [
    buf.toString('utf8'),
    tryDecodeBuffer(buf, 'win1251'),
    tryDecodeBuffer(buf, 'cp1251'),
    tryDecodeBuffer(buf, 'cp866'),
    tryDecodeBuffer(buf, 'ibm866'),
    tryDecodeBuffer(buf, 'koi8-r'),
    tryDecodeBuffer(buf, 'win1252'),
  ];
  return bestCandidate(candidates);
}
export function hasCyrillic(value: string): boolean {
  return CYRILLIC_TEST.test(value);
}
export function hasMojibakeSigns(value: string): boolean {
  return SUSPICIOUS_TEST.test(value);
}
export function hasReplacementChar(value: string): boolean {
  return value.includes('\uFFFD');
}
export function sanitizeText(value: string, maxLength = 160): string {
  return sanitizeVisible(value, maxLength);
}
function isOptionalPlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  if (OPTIONAL_PLACEHOLDERS.has(lower)) {
    return true;
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value)) {
    return true;
  }
  if (/^\d{8,10}$/.test(value)) {
    return true;
  }
  return false;
}
export function normalizeText(input: unknown, maxLength = 160): string {
  if (input == null) return '';
  let raw: string;
  if (Buffer.isBuffer(input)) {
    raw = decodeBufferPossibleEncodings(input);
  } else {
    raw = repairMojibake(String(input));
  }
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