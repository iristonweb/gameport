import fs from 'node:fs';
import path from 'node:path';
const root = process.argv[2] || 'C:\\projects\\GAMEPORT';
const outDir = path.join(root, 'ultra-review');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const maxTotalChars = 120000;
const maxFileChars = 6000;
const partChars = 55000;
const inputs = [
  path.join(root, 'critical-send', 'CRITICAL_SOURCE_BUNDLE.md'),
  path.join(root, 'CRITICAL_SOURCE_BUNDLE.md'),
  path.join(root, 'final-review-v2', 'MANUAL_REVIEW_EXCERPTS_V2.md'),
  path.join(root, 'CRITICAL_FILES_FOR_REVIEW.md'),
  path.join(root, 'FINAL_CODE.md'),
  path.join(root, 'P0_REVIEW.md')
].filter((p) => fs.existsSync(p));
function rel(p) {
  return path.relative(root, p).replaceAll('\\', '/');
}
function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}
function redactLine(line) {
  let s = line;
  s = s.replace(
    /^[ \t]*(?:export[ \t]+)?(AUTH_SECRET|DATABASE_URL|DIRECT_URL|ROBOKASSA_PASSWORD[123]|UPSTASH_REDIS_TOKEN|RCON_PASSWORD|STEAM_API_KEY|WEBHOOK_SECRET)[ \t]*=[ \t]*(?!process\.env)(\S+)/gim,
    '$1=[REDACTED]'
  );
  s = s.replace(
    /\b(password|passwd|secret|token|api[_-]?key|credential|authorization|rcon|webhook|hmac|signature)\b([ \t]*[:=][ \t]*)(['"])([^'"]{8,})\3/gi,
    '$1$2$3[REDACTED]$3'
  );
  s = s.replace(/\b[A-Za-z0-9+\/_=-]{40,}\b/g, '[REDACTED_TOKEN]');
  s = s.replace(/\/\/([^:@\/\s]+):([^@\/\s]+)@/g, '//[REDACTED]:[REDACTED]@');
  return s;
}
function redactContent(text) {
  return text.split(/\r?\n/).map(redactLine).join('\n');
}
function parseBundle(text) {
  const parts = [];
  const re = /^--- (?:PATTERN: .* \| )?FILE: (.+?)(?: : \d+)? ---$/gm;
  let m;
  let lastPath = null;
  let last = 0;
  while ((m = re.exec(text))) {
    if (lastPath) {
      parts.push({ file: lastPath, content: text.slice(last, m.index) });
    }
    lastPath = m[1].trim().replaceAll('\\', '/');
    last = m.index + m[0].length + 1;
  }
  if (lastPath) {
    parts.push({ file: lastPath, content: text.slice(last) });
  }
  return parts.filter((p) => p.content.trim());
}
const critical =
  /(?i)(robokassa|webhook|rcon|delivery|payment|order|donation|promo|giveaway|ticket|subscription|billing|auth|steam|session|middleware|hmac|ratelimit|schema|worker|gamedig|monitor|shop|admin|cron|diag)/;
const priority = [
  /webhooks\/robokassa/i,
  /payments\/robokassa/i,
  /shop\/payments/i,
  /shop\/checkout/i,
  /rcon/i,
  /delivery/i,
  /auth\/steam/i,
  /auth\/session/i,
  /auth\/guard/i,
  /admin-auth/i,
  /security\/hmac/i,
  /ratelimit/i,
  /cron\/retry-delivery/i,
  /diag\/session/i,
  /api\/admin/i,
  /schema/i,
  /worker/i,
  /promo/i,
  /giveaway/i,
  /ticket/i,
  /subscription/i,
  /billing/i,
  /checkout/i,
  /shop/i,
  /auth/i
];
function rank(file) {
  const f = file.toLowerCase();
  for (let i = 0; i < priority.length; i++) {
    if (priority[i].test(f)) return i;
  }
  return 999;
}
const collected = new Map();
if (inputs.length > 0) {
  for (const input of inputs) {
    const text = fs.readFileSync(input, 'utf8');
    const parsed = parseBundle(text);
    for (const item of parsed) {
      if (!critical.test(item.file)) continue;
      if (!collected.has(item.file)) {
        collected.set(item.file, item.content);
      }
    }
  }
}
if (collected.size === 0) {
  const explicit = [
    'package.json',
    'pnpm-workspace.yaml',
    'tsconfig.json',
    'next.config.ts',
    'next.config.mjs',
    'next.config.js',
    'vercel.json',
    '.env.example',
    'drizzle.config.ts',
    'tailwind.config.ts',
    'src/middleware.ts',
    'middleware.ts',
    'src/lib/auth.ts',
    'src/lib/auth/steam.ts',
    'src/lib/auth/session.ts',
    'src/lib/auth/session-server.ts',
    'src/lib/auth/guard.ts',
    'src/lib/auth/password.ts',
    'src/lib/admin-auth.ts',
    'src/lib/security/oauth-env.ts',
    'src/lib/security/hmac.ts',
    'src/lib/ratelimit.ts',
    'src/lib/rcon.ts',
    'src/lib/rcon-compat.ts',
    'src/lib/delivery.ts',
    'src/lib/payments/index.ts',
    'src/lib/payments/types.ts',
    'src/lib/payments/robokassa.ts',
    'app/api/v1.1/webhooks/robokassa/route.ts',
    'app/api/v1.1/shop/payments/route.ts',
    'app/api/v1.1/shop/checkout/route.ts',
    'app/api/v1.1/auth/login/route.ts',
    'app/api/v1.1/auth/register/route.ts',
    'app/api/v1.1/promo/apply/route.ts',
    'app/api/v1/giveaways/[id]/enter/route.ts',
    'app/api/v1/tickets/route.ts',
    'app/api/admin/subscriptions/route.ts',
    'app/api/cron/retry-delivery/route.ts',
    'app/api/diag/session/route.ts',
    'app/api/auth/steam/login/route.ts',
    'app/api/auth/steam/callback/route.ts',
    'app/api/auth/logout/route.ts',
    'workers/delivery.ts',
    'packages/worker/src/index.ts',
    'packages/db/src/schema/index.ts',
    'packages/db/src/schema/autodonate.ts'
  ];
  for (const r of explicit) {
    const full = path.resolve(root, r);
    if (!isFile(full)) continue;
    let raw = fs.readFileSync(full, 'utf8');
    if (!raw.trim()) continue;
    if (raw.length > maxFileChars) {
      raw = raw.slice(0, maxFileChars) + '\n... FILE_TRUNCATED\n';
    }
    collected.set(r.replaceAll('\\', '/'), raw);
  }
  const dirs = [
    ['app/api/v1.1', /\.ts$/],
    ['app/api/v1', /\.ts$/],
    ['app/api/admin', /\.ts$/],
    ['app/api/cron', /\.ts$/],
    ['app/api/diag', /\.ts$/],
    ['app/api/auth', /\.ts$/],
    ['src/app/api/v1.1', /\.ts$/],
    ['src/app/api/v1', /\.ts$/],
    ['src/app/api/admin', /\.ts$/],
    ['src/app/api/cron', /\.ts$/],
    ['src/app/api/diag', /\.ts$/],
    ['src/app/api/auth', /\.ts$/],
    ['packages/worker/src', /\.(ts|js|mjs|cjs)$/],
    ['packages/db/src/schema', /\.ts$/],
    ['workers', /\.(ts|js|mjs|cjs)$/]
  ];
  function walk(dir, extRe) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, extRe);
        continue;
      }
      if (!entry.isFile() || !extRe.test(entry.name)) continue;
      const r = rel(full);
      if (!critical.test(r)) continue;
      if (collected.has(r)) continue;
      let raw = fs.readFileSync(full, 'utf8');
      if (!raw.trim()) continue;
      if (raw.length > maxFileChars) {
        raw = raw.slice(0, maxFileChars) + '\n... FILE_TRUNCATED\n';
      }
      collected.set(r, raw);
    }
  }
  for (const [dir, extRe] of dirs) {
    walk(path.resolve(root, dir), extRe);
  }
}
const sorted = [...collected.entries()].sort((a, b) => {
  const ra = rank(a[0]);
  const rb = rank(b[0]);
  if (ra !== rb) return ra - rb;
  return a[0].localeCompare(b[0]);
});
let bundle = '# ULTRA REVIEW PACKET\n';
bundle += `root: ${root}\n`;
bundle += `generated: ${new Date().toISOString()}\n`;
bundle += `inputs: ${inputs.map(rel).join(', ') || 'direct-files'}\n`;
let included = 0;
const manifest = [];
for (const [file, raw] of sorted) {
  if (included >= maxTotalChars) break;
  let text = raw;
  if (text.length > maxFileChars) {
    text = text.slice(0, maxFileChars) + '\n... FILE_TRUNCATED\n';
  }
  const safe = redactContent(text);
  const header = `\n--- FILE: ${file} ---\n`;
  let chunk = header + safe + '\n';
  if (included + chunk.length > maxTotalChars) {
    const remaining = Math.max(0, maxTotalChars - included);
    chunk = chunk.slice(0, remaining) + '\n... BUNDLE_TRUNCATED\n';
  }
  bundle += chunk;
  included += chunk.length;
  manifest.push(file);
}
const guardPath = path.join(root, 'critical-send', 'GUARDRAILS.md');
if (fs.existsSync(guardPath) && included < maxTotalChars - 12000) {
  let guard = fs.readFileSync(guardPath, 'utf8');
  if (guard.length > 12000) {
    guard = guard.slice(0, 12000) + '\n... GUARDRAILS_TRUNCATED\n';
  }
  const safeGuard = redactContent(guard);
  const header = `\n--- FILE: critical-send/GUARDRAILS.md ---\n`;
  let chunk = header + safeGuard + '\n';
  if (included + chunk.length > maxTotalChars) {
    const remaining = Math.max(0, maxTotalChars - included);
    chunk = chunk.slice(0, remaining) + '\n... BUNDLE_TRUNCATED\n';
  }
  bundle += chunk;
  included += chunk.length;
  manifest.push('critical-send/GUARDRAILS.md');
}
fs.writeFileSync(path.join(outDir, 'ULTRA_REVIEW.md'), bundle, 'utf8');
fs.writeFileSync(path.join(outDir, 'MANIFEST_ULTRA.txt'), manifest.join('\n'), 'utf8');
let offset = 0;
let partNum = 1;
while (offset < bundle.length) {
  const chunk = bundle.slice(offset, offset + partChars);
  const name = `ultra-part-${String(partNum).padStart(2, '0')}.md`;
  fs.writeFileSync(path.join(outDir, name), chunk, 'utf8');
  offset += chunk.length;
  partNum++;
}
const leakRe =
  /^[ \t]*(?:export[ \t]+)?(AUTH_SECRET|DATABASE_URL|DIRECT_URL|ROBOKASSA_PASSWORD[123]|UPSTASH_REDIS_TOKEN|RCON_PASSWORD|STEAM_API_KEY|WEBHOOK_SECRET)[ \t]*=[ \t]*(?!process\.env)([A-Za-z0-9+\/_=-]{12,})/gim;
const leaks = [];
for (const name of fs.readdirSync(outDir)) {
  if (!name.endsWith('.md')) continue;
  const content = fs.readFileSync(path.join(outDir, name), 'utf8');
  if (leakRe.test(content)) {
    leaks.push(name);
  }
  leakRe.lastIndex = 0;
}
if (leaks.length > 0) {
  console.log('LEAKS_FOUND_DO_NOT_ATTACH');
  console.log(leaks.join('\n'));
} else {
  console.log('ATTACH THESE FILES:');
  console.log(
    fs
      .readdirSync(outDir)
      .map((x) => path.join(outDir, x))
      .join('\n')
  );
}
console.log('\n--- ULTRA PREVIEW ---');
console.log(bundle.split('\n').slice(0, 120).join('\n'));
