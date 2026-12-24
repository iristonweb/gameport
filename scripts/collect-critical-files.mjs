import fs from 'node:fs';
import path from 'node:path';
const root = process.argv[2] || 'C:\\projects\\GAMEPORT';
const outDir = path.join(root, 'critical-send');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const maxBundleChars = 280000;
const maxFileChars = 55000;
const partChars = 55000;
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
const files = new Set();
function addRel(relPath) {
  const full = path.resolve(root, relPath);
  if (isFile(full)) files.add(full);
}
explicit.forEach(addRel);
function walk(dir, predicate) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, predicate);
    } else if (entry.isFile() && predicate(entry.name)) {
      files.add(full);
    }
  }
}
walk(path.join(root, 'app/api/v1.1'), (name) => name === 'route.ts');
walk(path.join(root, 'app/api/v1'), (name) => name === 'route.ts');
walk(path.join(root, 'app/api/admin'), (name) => name === 'route.ts');
walk(path.join(root, 'app/api/cron'), (name) => name === 'route.ts');
walk(path.join(root, 'app/api/diag'), (name) => name === 'route.ts');
walk(path.join(root, 'app/api/auth'), (name) => name === 'route.ts');
walk(path.join(root, 'src/app/api/v1.1'), (name) => name === 'route.ts');
walk(path.join(root, 'src/app/api/v1'), (name) => name === 'route.ts');
walk(path.join(root, 'src/app/api/admin'), (name) => name === 'route.ts');
walk(path.join(root, 'src/app/api/cron'), (name) => name === 'route.ts');
walk(path.join(root, 'src/app/api/diag'), (name) => name === 'route.ts');
walk(path.join(root, 'src/app/api/auth'), (name) => name === 'route.ts');
walk(path.join(root, 'packages/worker/src'), (name) => /\.(ts|js|mjs|cjs)$/.test(name));
walk(path.join(root, 'packages/db/src/schema'), (name) => name.endsWith('.ts'));
walk(path.join(root, 'workers'), (name) => /\.(ts|js|mjs|cjs)$/.test(name));
walk(path.join(root, 'src/lib'), (name) => {
  return /\.(ts|tsx)$/.test(name) &&
    /auth|payment|rcon|delivery|security|ratelimit|hmac|steam|session|guard|password|admin|promo|giveaway|ticket|subscription|billing/i.test(name);
});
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
function rank(p) {
  const r = rel(p).toLowerCase();
  for (let i = 0; i < priority.length; i++) {
    if (priority[i].test(r)) return i;
  }
  return 999;
}
const sorted = [...files].sort((a, b) => {
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra - rb;
  return rel(a).localeCompare(rel(b));
});
let bundle = '# CRITICAL SOURCE FILES\n';
bundle += `root: ${root}\n`;
bundle += `generated: ${new Date().toISOString()}\n`;
let includedChars = 0;
const includedFiles = [];
const texts = new Map();
for (const full of sorted) {
  if (includedChars >= maxBundleChars) break;
  let raw;
  try {
    raw = fs.readFileSync(full, 'utf8');
  } catch (e) {
    continue;
  }
  if (!raw.trim()) continue;
  if (raw.length > maxFileChars) {
    raw = raw.slice(0, maxFileChars) + '\n... FILE_TRUNCATED\n';
  }
  const safe = redactContent(raw);
  texts.set(full, safe);
  const header = `\n--- FILE: ${rel(full)} ---\n`;
  let chunk = header + safe + '\n';
  if (includedChars + chunk.length > maxBundleChars) {
    const remaining = Math.max(0, maxBundleChars - includedChars);
    chunk = chunk.slice(0, remaining) + '\n... BUNDLE_TRUNCATED\n';
  }
  bundle += chunk;
  includedChars += chunk.length;
  includedFiles.push(full);
}
fs.writeFileSync(path.join(outDir, 'CRITICAL_SOURCE_BUNDLE.md'), bundle, 'utf8');
let offset = 0;
let partNum = 1;
while (offset < bundle.length) {
  const chunk = bundle.slice(offset, offset + partChars);
  const name = `critical-part-${String(partNum).padStart(2, '0')}.md`;
  fs.writeFileSync(path.join(outDir, name), chunk, 'utf8');
  offset += chunk.length;
  partNum++;
}
fs.writeFileSync(
  path.join(outDir, 'MANIFEST.txt'),
  includedFiles.map(rel).join('\n'),
  'utf8'
);
let guard = '# GUARDRAILS PRELIMINARY CHECK\n\n';
function has(text, re) {
  return re.test(text);
}
function mark(ok, label) {
  return `${ok ? 'OK' : 'MISSING'}: ${label}`;
}
for (const full of includedFiles) {
  const r = rel(full);
  const text = texts.get(full) || '';
  const rows = [];
  if (/robokassa|payments|checkout|webhook/i.test(r)) {
    rows.push(mark(has(text, /SignatureValue/i), 'Robokassa SignatureValue check'));
    rows.push(mark(has(text, /timingSafeEqual|createHash|createHmac/i), 'crypto hash / safe compare'));
    rows.push(mark(has(text, /OutSum|amount/i), 'amount validation'));
    rows.push(mark(has(text, /InvId|orderId|order\.id/i), 'InvId / order reference'));
    rows.push(mark(has(text, /idempoten|paymentEvents|providerEventId|already|processed/i), 'idempotency'));
    rows.push(mark(has(text, /product|price|amountMinor|snapshot/i), 'server-side price/product source'));
  }
  if (/rcon/i.test(r)) {
    rows.push(mark(has(text, /allowlist|allowedCommands|blockedCommands|dangerous/i), 'RCON allowlist / dangerous block'));
    rows.push(mark(has(text, /audit|log/i), 'RCON audit log'));
    rows.push(mark(has(text, /timeout/i), 'RCON timeout'));
    rows.push(mark(has(text, /rate|limit|429/i), 'RCON rate limit'));
  }
  if (/cron|retry-delivery/i.test(r)) {
    rows.push(mark(has(text, /CRON_SECRET|X-Cron|Authorization|Bearer|secret/i), 'cron authorization'));
    rows.push(mark(has(text, /idempoten|processed|already|queue|job/i), 'retry idempotency / queue control'));
  }
  if (/diag/i.test(r)) {
    rows.push(mark(has(text, /admin|requireAdmin|guard|session|secret/i), 'diag authorization'));
  }
  if (/admin/i.test(r)) {
    rows.push(mark(has(text, /requireAdmin|admin-auth|role|permission|scope/i), 'admin role guard'));
  }
  if (/auth|session|login|register|steam/i.test(r)) {
    rows.push(mark(has(text, /getServerSession|session-server|auth\(/i), 'server session check'));
    rows.push(mark(has(text, /role|admin|owner|permission|scope/i), 'role / scope check'));
    rows.push(mark(has(text, /ratelimit|rate|429|too many/i), 'auth rate limit'));
  }
  if (/promo/i.test(r)) {
    rows.push(mark(has(text, /transaction|forUpdate|lock|atomic/i), 'promo atomic usage'));
    rows.push(mark(has(text, /expiresAt|startsAt|maxUses|usedCount/i), 'promo limits/expiry'));
  }
  if (/giveaway/i.test(r)) {
    rows.push(mark(has(text, /unique|already|entry/i), 'giveaway duplicate entry guard'));
    rows.push(mark(has(text, /transaction|forUpdate|lock|atomic/i), 'giveaway transaction'));
    rows.push(mark(!has(text, /Math\.random/i), 'avoid Math.random for winner'));
  }
  if (has(text, /Math\.random/i)) {
    rows.push('WARN: Math.random detected');
  }
  if (has(text, /dangerouslySetInnerHTML|innerHTML\s*=/i)) {
    rows.push('WARN: HTML injection surface detected');
  }
  if (has(text, /child_process|execSync|spawnSync/i)) {
    rows.push('WARN: process execution surface detected');
  }
  if (rows.length > 0) {
    guard += `## ${r}\n`;
    guard += rows.map((x) => `- ${x}`).join('\n');
    guard += '\n\n';
  }
}
fs.writeFileSync(path.join(outDir, 'GUARDRAILS.md'), guard, 'utf8');
const leakRe = /^[ \t]*(?:export[ \t]+)?(AUTH_SECRET|DATABASE_URL|DIRECT_URL|ROBOKASSA_PASSWORD[123]|UPSTASH_REDIS_TOKEN|RCON_PASSWORD|STEAM_API_KEY|WEBHOOK_SECRET)[ \t]*=[ \t]*(?!process\.env)([A-Za-z0-9+\/_=-]{12,})/gim;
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
  console.log(fs.readdirSync(outDir).map((x) => path.join(outDir, x)).join('\n'));
}
console.log('\n--- GUARDRAILS PREVIEW ---');
console.log(guard.split('\n').slice(0, 160).join('\n'));
