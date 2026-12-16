import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const skipDirs = new Set(['node_modules', '.next', 'dist', 'build', 'coverage', '.git', '.turbo', 'logs']);
const sourceExtensions = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);
function walk(dir, files = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return files;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (skipDirs.has(entry.name) || entry.name.startsWith('.gameport-')) {
        continue;
      }
      walk(full, files);
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}
const files = walk(root);
const rel = (p) => path.relative(root, p).replace(/\\/g, '/');
const read = (p) => {
  try {
    return fs.readFileSync(p, 'utf8');
  } catch {
    return '';
  }
};
const parseJson = (p) => {
  try {
    return JSON.parse(read(path.join(root, p)));
  } catch {
    return null;
  }
};
const snippet = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 180);
const sourceFiles = files.filter((f) => sourceExtensions.has(path.extname(f)));
const allRel = files.map(rel);
const pages = allRel.filter((r) => r.startsWith('app/') && (/\/page\.(tsx|jsx)$/.test(r) || r === 'app/page.tsx'));
const layouts = allRel.filter((r) => r.startsWith('app/') && (/\/layout\.(tsx|jsx)$/.test(r) || r === 'app/layout.tsx'));
const apiRoutes = allRel.filter((r) => r.startsWith('app/api/') && /\/route\.(ts|tsx|js|jsx)$/.test(r));
const patterns = [
  ['dangerouslySetInnerHTML', /dangerouslySetInnerHTML/g],
  ['eval(', /\beval\s*\(/g],
  ['new Function(', /new\s+Function\s*\(/g],
  ['child_process/execSync/spawnSync', /\bchild_process\b|\bexecSync\b|\bspawnSync\b/g],
  ['RCON', /\brcon\b|\brcon_password\b/gi],
  ['raw SQL', /\.raw\s*\(|\.sql\s*\[/g],
];
const findings = {
  dangerous: [],
  risky: [],
  envNames: new Set(),
  usage: {
    normalizeText: [],
    normalizeServerName: [],
    dedupeByAddressPort: [],
    sanitizeBlogHtml: [],
    SanitizedHtml: [],
  },
};
for (const file of sourceFiles) {
  const r = rel(file);
  const content = read(file);
  const lines = content.split(/\r?\n/);
  for (const [label, regex] of patterns) {
    regex.lastIndex = 0;
    let match;
    while ((match = regex.exec(content)) !== null) {
      const line = content.slice(0, match.index).split(/\r?\n/).length;
      const item = {
        label,
        file: r,
        line,
        snippet: snippet(lines[line - 1]),
      };
      if (label === 'dangerouslySetInnerHTML') {
        findings.dangerous.push(item);
      } else {
        findings.risky.push(item);
      }
    }
  }
  const envRegex = /process\.env\.([A-Za-z0-9_]+)/g;
  let envMatch;
  while ((envMatch = envRegex.exec(content)) !== null) {
    findings.envNames.add(envMatch[1]);
  }
  for (const key of Object.keys(findings.usage)) {
    if (content.includes(key)) {
      findings.usage[key].push(r);
    }
  }
}
const dangerousOutside = findings.dangerous.filter((d) => !d.file.endsWith('SanitizedHtml.tsx'));
const envNames = Array.from(findings.envNames).sort();
const pkg = parseJson('package.json') || {};
const deps = Object.assign({}, pkg.dependencies || {}, pkg.devDependencies || {});
const requiredRuntime = ['iconv-lite', 'sanitize-html', 'zod'];
const missingRuntime = requiredRuntime.filter((d) => !deps[d]);
const missingTypes = !deps['@types/sanitize-html'];
const enginesNode = (pkg.engines && pkg.engines.node) || null;
const packageScripts = Object.keys(pkg.scripts || {}).sort();
const vercel = parseJson('vercel.json') || {};
const vercelFunctions = vercel.functions || {};
const hasApiFunctionConfig = Boolean(vercelFunctions['app/api/**/*.ts']);
const sanitizedComponentExists = allRel.includes('components/gameport/SanitizedHtml.tsx');
const healthRouteExists = allRel.includes('app/api/health/route.ts') || allRel.includes('app/api/v1.1/health/route.ts');
const massMaxFile = sourceFiles.find((f) => rel(f) === 'scripts/mass-max.ts');
const massMaxContent = massMaxFile ? read(massMaxFile) : '';
const massMaxUsesDedupe = /dedupeByAddressPort|dedupeServers|chunk\(/.test(massMaxContent);
const massMaxHasConflict = /ON CONFLICT|onConflictDoUpdate|onConflictDoNothing/i.test(massMaxContent);
const catalogFile = sourceFiles.find((f) => rel(f) === 'app/api/v1.1/server/catalog/route.ts');
const catalogContent = catalogFile ? read(catalogFile) : '';
const catalogUsesNormalize = /normalizeText|normalizeServerName/.test(catalogContent);
const blogPages = sourceFiles.filter((f) => rel(f).startsWith('app/blog/') && /page\.(tsx|jsx)$/.test(rel(f)));
const blogUnsafe = blogPages
  .filter((f) => {
    const c = read(f);
    return c.includes('dangerouslySetInnerHTML') && !c.includes('SanitizedHtml');
  })
  .map(rel);
const md = [];
md.push('# GAMEPORT Diagnostics');
md.push('');
md.push('Generated: ' + new Date().toISOString());
md.push('');
md.push('## Summary');
md.push('- Pages: ' + pages.length);
md.push('- Layouts: ' + layouts.length);
md.push('- API routes: ' + apiRoutes.length);
md.push('- dangerouslySetInnerHTML total: ' + findings.dangerous.length);
md.push('- dangerouslySetInnerHTML outside SanitizedHtml: ' + dangerousOutside.length);
md.push('- Risky matches: ' + findings.risky.length);
md.push('- Missing runtime deps: ' + (missingRuntime.length || 0));
md.push('');
function pushSection(title, items, formatter) {
  md.push('## ' + title);
  if (!items || items.length === 0) {
    md.push('None');
  } else {
    for (const item of items) {
      md.push(formatter ? formatter(item) : '- ' + item);
    }
  }
  md.push('');
}
pushSection('Pages', pages);
pushSection('Layouts', layouts);
pushSection('API routes', apiRoutes);
pushSection(
  'dangerouslySetInnerHTML findings',
  findings.dangerous,
  (d) => '- ' + d.file + ':' + d.line + ' :: ' + d.snippet
);
pushSection(
  'Risky findings',
  findings.risky,
  (d) => '- ' + d.file + ':' + d.line + ' [' + d.label + '] :: ' + d.snippet
);
pushSection('Environment variable names referenced', envNames);
md.push('## Usage map');
for (const key of Object.keys(findings.usage)) {
  md.push('- ' + key + ': ' + (findings.usage[key].length > 0 ? findings.usage[key].join(', ') : 'not found'));
}
md.push('');
md.push('## Key file state');
md.push('- SanitizedHtml component: ' + (sanitizedComponentExists ? 'present' : 'missing'));
md.push('- Health route: ' + (healthRouteExists ? 'present' : 'missing'));
md.push('- package.json engines.node: ' + (enginesNode || 'missing'));
md.push('- package.json scripts: ' + (packageScripts.length > 0 ? packageScripts.join(', ') : 'none'));
md.push('- Missing runtime deps: ' + (missingRuntime.length > 0 ? missingRuntime.join(', ') : 'none'));
md.push('- Missing @types/sanitize-html: ' + (missingTypes ? 'yes' : 'no'));
md.push('- vercel.json API function config: ' + (hasApiFunctionConfig ? 'present' : 'missing'));
md.push('- scripts/mass-max.ts: ' + (massMaxFile ? 'present' : 'missing'));
md.push('- mass-max uses dedupe/chunk: ' + (massMaxFile ? (massMaxUsesDedupe ? 'yes' : 'no') : 'n/a'));
md.push('- mass-max has ON CONFLICT/upsert wording: ' + (massMaxFile ? (massMaxHasConflict ? 'yes' : 'no') : 'n/a'));
md.push('- catalog route: ' + (catalogFile ? 'present' : 'missing'));
md.push('- catalog uses normalize: ' + (catalogFile ? (catalogUsesNormalize ? 'yes' : 'no') : 'n/a'));
md.push('- blog unsafe pages: ' + (blogUnsafe.length > 0 ? blogUnsafe.join(', ') : 'none'));
md.push('');
const actions = [];
if (enginesNode !== '20.x') {
  actions.push('Set package.json engines.node to "20.x".');
}
if (missingRuntime.length > 0) {
  actions.push('Install missing runtime deps: ' + missingRuntime.join(', ') + '.');
}
if (missingTypes) {
  actions.push('Install @types/sanitize-html.');
}
if (!hasApiFunctionConfig) {
  actions.push('Ensure vercel.json contains functions["app/api/**/*.ts"] with memory and maxDuration.');
}
if (!sanitizedComponentExists) {
  actions.push('Create components/gameport/SanitizedHtml.tsx as the only approved HTML rendering boundary.');
}
if (dangerousOutside.length > 0) {
  const fileList = Array.from(new Set(dangerousOutside.map((d) => d.file))).join(', ');
  actions.push('Replace unsafe dangerouslySetInnerHTML with SanitizedHtml in: ' + fileList + '.');
}
if (blogUnsafe.length > 0) {
  actions.push('Patch blog pages to use SanitizedHtml: ' + blogUnsafe.join(', ') + '.');
}
if (massMaxFile && !massMaxUsesDedupe) {
  actions.push('Patch scripts/mass-max.ts to deduplicate by address/port before upsert and use chunked or staging-table writes.');
}
if (catalogFile && !catalogUsesNormalize) {
  actions.push('Patch /api/v1.1/server/catalog to normalize name/map/mode/tags before returning JSON.');
}
if (!healthRouteExists) {
  actions.push('Add /api/health and /api/v1.1/health routes.');
}
if (findings.risky.length > 0) {
  actions.push('Review risky matches: eval, new Function, child_process, RCON, raw SQL. Keep only justified and audited uses.');
}
actions.push('Run pnpm typecheck, pnpm lint, pnpm build and fix errors before starting premium UI iteration.');
actions.push('After diagnostics, commit docs/DIAGNOSTICS.md, docs/NEXT-ACTIONS.md, docs/QUALITY-GATES.md as the factual baseline.');
const next = [];
next.push('# GAMEPORT Next Actions');
next.push('');
next.push('Generated: ' + new Date().toISOString());
next.push('');
for (const action of actions) {
  next.push('- [ ] ' + action);
}
next.push('');
next.push('## Evidence');
next.push('- docs/DIAGNOSTICS.md');
next.push('- docs/QUALITY-GATES.md');
next.push('- scripts/diagnose-gameport.mjs');
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs', 'DIAGNOSTICS.md'), md.join('\n') + '\n', 'utf8');
fs.writeFileSync(path.join(root, 'docs', 'NEXT-ACTIONS.md'), next.join('\n') + '\n', 'utf8');
console.log('GAMEPORT diagnostics completed.');
console.log('pages=' + pages.length + ' apiRoutes=' + apiRoutes.length + ' dangerousTotal=' + findings.dangerous.length + ' dangerousOutsideSanitized=' + dangerousOutside.length + ' risky=' + findings.risky.length + ' missingDeps=' + missingRuntime.length);
console.log('Reports: docs/DIAGNOSTICS.md, docs/NEXT-ACTIONS.md');