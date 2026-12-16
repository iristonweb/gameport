import * as iconv from 'iconv-lite';
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const CYRILLIC = /[\u0400-\u04FF\u0500-\u052F]/;
const MOJIBAKE_SIGNS = /(â€|Ã.|Ð.|Ñ.|ï¿½|╨|╤|╢|▒|█)/;
export function hasCyrillic(value: string): boolean {
  return CYRILLIC.test(value);
}
export function hasMojibakeSigns(value: string): boolean {
  return MOJIBAKE_SIGNS.test(value);
}
export function hasReplacementChar(value: string): boolean {
  return value.includes('\uFFFD');
}
export function sanitizeText(value: string, maxLength = 160): string {
  return value
    .replace(CONTROL_CHARS, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}
export function decodeBufferPossibleCp1251(buf: Buffer): string {
  const utf8 = buf.toString('utf8');
  if (!hasMojibakeSigns(utf8) && !hasReplacementChar(utf8)) {
    return utf8;
  }
  try {
    const cp1251 = iconv.decode(buf, 'win1251');
    if (
      hasCyrillic(cp1251) ||
      (!hasMojibakeSigns(cp1251) && !hasReplacementChar(cp1251))
    ) {
      return cp1251;
    }
  } catch {}
  return utf8;
}
export function repairMojibake(input: string): string {
  // Case 1: UTF-8 bytes were incorrectly read as binary/Latin-1.
  try {
    const binary = Buffer.from(input, 'binary');
    const utf8 = binary.toString('utf8');
    if (
      utf8 !== input &&
      (hasCyrillic(utf8) || (!hasMojibakeSigns(utf8) && !hasReplacementChar(utf8)))
    ) {
      return utf8;
    }
  } catch {}
  // Case 2: CP1251 text was incorrectly decoded as UTF-8 and then stored as a string.
  try {
    const cp1251Bytes = iconv.encode(input, 'win1251');
    const utf8 = cp1251Bytes.toString('utf8');
    if (
      utf8 !== input &&
      (hasCyrillic(utf8) || (!hasMojibakeSigns(utf8) && !hasReplacementChar(utf8)))
    ) {
      return utf8;
    }
  } catch {}
  return input;
}
export function normalizeText(input: string | Buffer | null | undefined, maxLength = 160): string {
  if (input == null) return '';
  const raw = Buffer.isBuffer(input)
    ? decodeBufferPossibleCp1251(input)
    : repairMojibake(String(input));
  return sanitizeText(raw, maxLength);
}
export function normalizeNullable(input: string | Buffer | null | undefined, maxLength = 160): string | null {
  const value = normalizeText(input, maxLength);
  return value.length > 0 ? value : null;
}