import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const outPath = path.join(root, 'docs', 'INSPECTION.md');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
const out = [];
function redact(value) {
  return String(value || '')
    .replace(/([A-Za-z_]*(?:password|secret|token|key|apikey|authorization)[A-Za-z_]*)\s*[:=]\s*(['"])[^'"]*\2/gi, '$1: $2[REDACTED]$2')
    .replace(/(process\.env\.[A-Z0-9_]+)\s*[:=]\s*(['"])[^'"]*\2/gi, '$1: $2[REDACTED]$2');
}
function read(rel) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) return null;
  return fs.readFileSync(full, 'utf8');
}
function exists(rel) {
  return fs.existsSync(path.join(root, rel));
}
function section(title, content) {
  out.push('## ' + title);
  out.push('');
  if (content == null) {
    out.push('File missing.');
  } else {
    out.push('```ts');
    out.push(redact(content));
    out.push('```');
  }
  out.push('');
}
function limited(content, maxLines = 300) {
  if (!content) return content;
  const lines = content.split(/\r?\n/);
  if (lines.length <= maxLines) return content;
  return lines.slice(0, maxLines).join('\n') + '\n\n... truncated, full file on disk ...\n';
}
function snippetAround(rel, pattern, context = 3, maxMatches = 20) {
  const content = read(rel);
  if (!content) return rel + ' missing';
  const lines = content.split(/\r?\n/);
  const result = [];
  let matches = 0;
  for (let i = 0; i < lines.length && matches < maxMatches; i++) {
    if (pattern.test(lines[i])) {
      matches++;
      const start = Math.max(0, i - context);
      const end = Math.min(lines.length - 1, i + context);
      result.push(`--- ${rel}:${i + 1} ---`);
      result.push(lines.slice(start, end + 1).map(redact).join('\n'));
      result.push('');
    }
  }
  if (matches === 0) return `No matches for ${pattern} in ${rel}`;
  return result.join('\n');
}
out.push('# GAMEPORT Exact Inspection');
out.push('');
out.push('Generated: ' + new Date().toISOString());
out.push('');
section('proxy.ts', limited(read('proxy.ts'), 400));
section('middleware.ts', limited(read('middleware.ts'), 400));
section(
  'app/blog/[slug]/page.tsx around dangerouslySetInnerHTML',
  snippetAround('app/blog/[slug]/page.tsx', /dangerouslySetInnerHTML|SanitizedHtml|post\.content/, 5, 8)
);
const massMax = read('scripts/mass-max.ts');
if (massMax && massMax.split(/\r?\n/).length <= 350) {
  section('scripts/mass-max.ts full', limited(massMax, 350));
} else {
  section(
    'scripts/mass-max.ts upsert/insert/dedupe snippets',
    snippetAround('scripts/mass-max.ts', /onConflict|insert|values|dedupe|chunk|servers|address|port|updatedAt/i, 6, 25)
  );
}
const catalog = read('app/api/v1.1/server/catalog/route.ts');
if (catalog && catalog.split(/\r?\n/).length <= 350) {
  section('app/api/v1.1/server/catalog/route.ts full', limited(catalog, 350));
} else {
  section(
    'app/api/v1.1/server/catalog/route.ts response snippets',
    snippetAround('app/api/v1.1/server/catalog/route.ts', /return|NextResponse|json|data|servers|map|name|mode|tags|normalize/i, 6, 25)
  );
}
const eslintFiles = fs.readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isFile() && /^(eslint\.config\.[cm]?[jt]s|\.eslintrc(\.[cm]?[jt]s)?(\.json)?)$/.test(entry.name))
  .map((entry) => entry.name);
out.push('## ESLint config files found');
out.push(eslintFiles.length ? eslintFiles.join('\n') : 'None');
out.push('');
for (const file of eslintFiles) {
  section(file, limited(read(file), 220));
}
section('next.config.ts', limited(read('next.config.ts'), 260));
section('vercel.json', limited(read('vercel.json'), 120));
const pkgRaw = read('package.json');
let pkg = null;
try { pkg = JSON.parse(pkgRaw || '{}'); } catch {}
if (pkg) {
  const relevantDeps = Object.assign({}, pkg.dependencies || {}, pkg.devDependencies || {});
  const eslintDeps = Object.keys(relevantDeps).filter((k) => /eslint|prettier|typescript|next/i.test(k));
  const scripts = pkg.scripts || {};
  out.push('## package.json relevant scripts');
  out.push('```json');
  out.push(JSON.stringify(Object.fromEntries(Object.entries(scripts).filter(([k]) => /lint|typecheck|build|test|worker|db/i.test(k))), null, 2));
  out.push('```');
  out.push('');
  out.push('## package.json relevant dependencies');
  out.push('```json');
  out.push(JSON.stringify(Object.fromEntries(eslintDeps.map((k) => [k, relevantDeps[k]])), null, 2));
  out.push('```');
  out.push('');
}
const inspection = out.join('\n') + '\n';
fs.writeFileSync(outPath, inspection, 'utf8');
console.log('Inspection written to docs/INSPECTION.md');
console.log('');
console.log(inspection.split(/\r?\n/).slice(0, 260).join('\n'));
if (inspection.split(/\r?\n/).length > 260) {
  console.log('... full inspection in docs/INSPECTION.md ...');
}