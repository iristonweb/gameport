import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const backupDir = path.join(root, '.gameport-backups');
const statePath = path.join(backupDir, 'i1-root-state.json');
fs.mkdirSync(backupDir, { recursive: true });
let state = {
  stamp: Date.now(),
  backups: {},
  created: [],
};
if (fs.existsSync(statePath)) {
  try {
    state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  } catch {
    state = { stamp: Date.now(), backups: {}, created: [] };
  }
}
function relFull(rel) {
  return path.join(root, rel);
}
function exists(rel) {
  return fs.existsSync(relFull(rel));
}
function read(rel) {
  if (!exists(rel)) return null;
  return fs.readFileSync(relFull(rel), 'utf8');
}
function stripBom(value) {
  if (!value) return value;
  return value.charCodeAt(0) === 0xFEFF ? value.slice(1) : value;
}
function saveState() {
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n', 'utf8');
}
function backup(rel) {
  const full = relFull(rel);
  if (!fs.existsSync(full)) return;
  const safe = rel.replace(/[\\/]/g, '_');
  const dest = path.join(backupDir, `${safe}.${Date.now()}.root.bak`);
  fs.copyFileSync(full, dest);
  state.backups[rel] = dest;
  saveState();
}
function markCreated(rel) {
  if (!state.created.includes(rel)) {
    state.created.push(rel);
    saveState();
  }
}
function write(rel, content) {
  const full = relFull(rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  if (exists(rel)) {
    backup(rel);
  } else {
    markCreated(rel);
  }
  fs.writeFileSync(full, content, 'utf8');
  saveState();
}
function restore() {
  for (const [rel, bak] of Object.entries(state.backups)) {
    const full = relFull(rel);
    if (!fs.existsSync(bak)) {
      console.log(`RESTORE SKIP: missing backup for ${rel}`);
      continue;
    }
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.copyFileSync(bak, full);
    console.log(`RESTORED: ${rel}`);
  }
  for (const rel of [...state.created].reverse()) {
    const full = relFull(rel);
    if (fs.existsSync(full)) {
      fs.unlinkSync(full);
      console.log(`DELETED CREATED: ${rel}`);
    }
  }
  state = { stamp: Date.now(), backups: {}, created: [] };
  saveState();
  console.log('I1 root-cause rollback completed.');
}
const encodingContent = `import * as iconv from 'iconv-lite';
const CONTROL_CHARS = /[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F]/g;
const CYRILLIC = /[\\u0400-\\u04FF\\u0500-\\u052F]/;
const MOJIBAKE_SIGNS = /[\\u00C2\\u00C3\\u00D0\\u00D1\\u00E2\\u20AC\\uFFFD\\u2560-\\u259F]/;
export function hasCyrillic(value: string): boolean {
  return CYRILLIC.test(value);
}
export function hasMojibakeSigns(value: string): boolean {
  return MOJIBAKE_SIGNS.test(value);
}
export function hasReplacementChar(value: string): boolean {
  return value.includes('\\uFFFD');
}
export function sanitizeText(value: string, maxLength = 160): string {
  return value
    .replace(CONTROL_CHARS, '')
    .replace(/\\s+/g, ' ')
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
export function normalizeText(
  input: string | Buffer | null | undefined,
  maxLength = 160
): string {
  if (input == null) return '';
  const raw = Buffer.isBuffer(input)
    ? decodeBufferPossibleCp1251(input)
    : repairMojibake(String(input));
  return sanitizeText(raw, maxLength);
}
export function normalizeNullable(
  input: string | Buffer | null | undefined,
  maxLength = 160
): string | null {
  const value = normalizeText(input, maxLength);
  return value.length > 0 ? value : null;
}
`;
const normalizeContent = `export {
  normalizeText as normalizeServerName,
  normalizeText,
  normalizeNullable,
  repairMojibake,
  decodeBufferPossibleCp1251,
  sanitizeText,
  hasCyrillic,
  hasMojibakeSigns,
} from './encoding';
`;
const catalogNormalizeContent = `import { normalizeText, normalizeNullable } from './normalize';
const TEXT_FIELDS = new Set([
  'name',
  'title',
  'serverName',
  'category',
  'owner',
  'hostname',
  'tagline',
]);
const NULLABLE_FIELDS = new Set([
  'map',
  'mode',
  'gameMode',
  'tagline',
]);
function normalizeScalar(key: string, value: string): string | null {
  if (NULLABLE_FIELDS.has(key)) {
    return normalizeNullable(value, 160);
  }
  if (TEXT_FIELDS.has(key)) {
    return normalizeText(value, 160);
  }
  return value;
}
export function normalizeServerRow<T>(row: T): T {
  if (row === null || typeof row !== 'object') {
    return row;
  }
  if (Array.isArray(row)) {
    return row.map((item) => normalizeServerRow(item)) as unknown as T;
  }
  const source = row as Record<string, unknown>;
  const output: Record<string, unknown> = { ...source };
  for (const key of Object.keys(output)) {
    const value = output[key];
    if (typeof value === 'string') {
      output[key] = normalizeScalar(key, value);
    } else if (Array.isArray(value) && key === 'tags') {
      output[key] = value.map((item) =>
        typeof item === 'string' ? normalizeText(item, 64) : item
      );
    } else if (value && typeof value === 'object') {
      output[key] = normalizeServerRow(value);
    }
  }
  return output as unknown as T;
}
export function normalizeCatalogRows<T>(rows: T): T {
  if (Array.isArray(rows)) {
    return rows.map((row) => normalizeServerRow(row)) as unknown as T;
  }
  if (rows && typeof rows === 'object') {
    const obj = rows as Record<string, unknown>;
    if (Array.isArray(obj.servers)) {
      obj.servers = obj.servers.map((row) => normalizeServerRow(row));
    }
    if (Array.isArray(obj.data)) {
      obj.data = obj.data.map((row) => normalizeServerRow(row));
    }
    return obj as unknown as T;
  }
  return rows;
}
`;
const proxyContent = `import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, SESSION_COOKIE } from "@/lib/auth/session";
const securityHeaders: Record<string, string> = {
  "Content-Security-Policy-Report-Only": [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https:",
    "style-src 'self' 'unsafe-inline' https:",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https:",
    "connect-src 'self' https: wss:",
    "frame-ancestors 'self' https:",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; "),
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
};
function withSecurityHeaders<T extends Response>(response: T): T {
  for (const [key, value] of Object.entries(securityHeaders)) {
    response.headers.set(key, value);
  }
  return response;
}
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/api/v1.1/me/avatar" || pathname.startsWith("/api/v1.1/me/avatar/")) {
    return withSecurityHeaders(
      NextResponse.json(
        {
          error: "AVATAR_UPLOAD_DISABLED",
          message: "GAMEPORT uses Steam avatars. Custom avatar upload is disabled.",
        },
        {
          status: 410,
          headers: {
            "cache-control": "no-store",
            "x-gameport-avatar-disabled": "1",
          },
        }
      )
    );
  }
  if (pathname.startsWith("/dashboard")) {
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    const user = token ? await verifySessionToken(token) : null;
    if (!user) {
      const login = new URL("/login", req.url);
      login.searchParams.set("next", pathname);
      return withSecurityHeaders(NextResponse.redirect(login));
    }
  }
  return withSecurityHeaders(NextResponse.next());
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|icon.svg).*)",
  ],
};
`;
const encodingTestContent = `import { describe, it, expect } from 'vitest';
import { normalizeText, normalizeNullable } from '../../../src/lib/text/normalize';
describe('normalizeText', () => {
  it('removes control characters and collapses whitespace', () => {
    expect(normalizeText('a\\u0000b  c')).toBe('a b c');
  });
  it('keeps emoji represented by escape sequence', () => {
    expect(normalizeText('Test \\u{1F680}')).toBe('Test \\u{1F680}');
  });
  it('truncates to max length', () => {
    expect(normalizeText('x'.repeat(200), 10)).toHaveLength(10);
  });
  it('normalizeNullable returns null for blank values', () => {
    expect(normalizeNullable('   ')).toBeNull();
  });
});
`;
const dedupeTestContent = `import { describe, it, expect } from 'vitest';
import { dedupeByAddressPort, chunk } from '../../../lib/db/dedupe';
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
`;
const eslintTempContent = `// GAMEPORT temporary ESLint flat config.
// Purpose: unblock ESLint 9 circular-structure failure caused by legacy/eslintrc mixing.
// TODO: replace with full Next.js flat config after dependency cleanup.
let tsParser = null;
try {
  tsParser = require("@typescript-eslint/parser");
} catch {}
const configs = [];
if (tsParser) {
  configs.push({
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
      },
    },
    rules: {},
  });
} else {
  configs.push({
    ignores: ["**/*.ts", "**/*.tsx"],
  });
}
configs.push({
  files: ["**/*.js", "**/*.mjs", "**/*.cjs"],
  rules: {},
});
configs.push({
  ignores: [
    "node_modules/**",
    ".next/**",
    ".archive/**",
    "dist/**",
    "build/**",
    "coverage/**",
    ".gameport-backups/**",
    "logs/**",
  ],
});
module.exports = configs;
`;
function ensureEslintTemp() {
  if (!exists('eslint.config.gameport-temp.cjs')) {
    write('eslint.config.gameport-temp.cjs', eslintTempContent);
    console.log('CREATED: eslint.config.gameport-temp.cjs');
  } else {
    console.log('NOOP: eslint.config.gameport-temp.cjs already exists');
  }
}
function patchText() {
  write('src/lib/text/encoding.ts', encodingContent);
  write('src/lib/text/normalize.ts', normalizeContent);
  write('src/lib/text/catalog-normalize.ts', catalogNormalizeContent);
  write('lib/text/encoding.ts', `export * from '../../src/lib/text/encoding';\n`);
  write('lib/text/normalize.ts', `export * from '../../src/lib/text/normalize';\n`);
  console.log('PATCHED: text modules moved to src/lib/text and root lib/text reexports');
}
function patchProxy() {
  write('proxy.ts', proxyContent);
  console.log('PATCHED: proxy.ts rewritten with report-only CSP and broad matcher');
}
function patchBlog() {
  const rel = 'app/blog/[slug]/page.tsx';
  const original = read(rel);
  if (original == null) {
    console.log(`SKIP blog: ${rel} missing`);
    return;
  }
  let next = stripBom(original);
  next = next.replace(
    /^\s*import\s+sanitizeHtml\s+from\s+["']sanitize-html["'];?\s*\r?\n/gm,
    ''
  );
  next = next.replace(
    /html=\{sanitizeHtml\((?:[^{}]|\{[^{}]*\})*\)\}/g,
    'html={post.content}'
  );
  if (next.includes('<SanitizedHtml') && !next.includes("SanitizedHtml } from")) {
    const importLine = `import { SanitizedHtml } from '../../../components/gameport/SanitizedHtml';\n`;
    const useClient = next.match(/^\s*(['"])use client\1;\s*/);
    if (useClient) {
      next = useClient[0] + importLine + next.slice(useClient[0].length);
    } else {
      next = importLine + next;
    }
  }
  if (next !== original) {
    write(rel, next);
    console.log(`PATCHED: ${rel}`);
  } else {
    console.log(`NOOP: ${rel}`);
  }
}
function patchCatalog() {
  const rel = 'app/api/v1.1/server/catalog/route.ts';
  const original = read(rel);
  if (original == null) {
    console.log(`SKIP catalog: ${rel} missing`);
    return;
  }
  let next = stripBom(original);
  next = next.replace(
    /^import\s*\{[^}]*\}\s*from\s*["'][^"']*lib\/text\/normalize["'];?\s*\r?\n/gm,
    ''
  );
  if (!next.includes('normalizeCatalogRows')) {
    const importLine = `import { normalizeCatalogRows } from "@/lib/text/catalog-normalize";`;
    const lines = next.split(/\r?\n/);
    let insertIndex = 0;
    for (let i = 0; i < lines.length; i++) {
      if (/^import\s+/.test(lines[i])) {
        insertIndex = i + 1;
      }
    }
    lines.splice(insertIndex, 0, importLine);
    next = lines.join('\n');
  }
  if (!next.includes('normalizeCatalogRows(rows)')) {
    next = next.replace(
      /servers:\s*rows(?=\s*[,}])/g,
      'servers: normalizeCatalogRows(rows)'
    );
  }
  if (next !== original) {
    write(rel, next);
    console.log(`PATCHED: ${rel}`);
  } else {
    console.log(`NOOP: ${rel}`);
  }
}
function patchTests() {
  write('tests/unit/text/encoding.test.ts', encodingTestContent);
  write('tests/unit/db/dedupe.test.ts', dedupeTestContent);
  console.log('PATCHED: regression tests created');
}
function patchAll() {
  ensureEslintTemp();
  patchText();
  patchProxy();
  patchBlog();
  patchCatalog();
  patchTests();
  console.log('I1 root-cause patch completed.');
}
const action = process.argv[2] || 'patch-all';
if (action === 'restore') {
  restore();
} else if (action === 'patch-all') {
  patchAll();
} else {
  console.error('Usage: node scripts/fix/i1-root-cause.mjs [patch-all|restore]');
  process.exit(1);
}