import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const target = path.join(root, 'app', 'blog', '[slug]', 'page.tsx');
const component = path.join(root, 'components', 'gameport', 'SanitizedHtml.tsx');
const backupDir = path.join(root, '.gameport-backups');
const reportPath = path.join(root, 'docs', 'BLOG-XSS-PATCH.md');
fs.mkdirSync(path.dirname(reportPath), { recursive: true });
fs.mkdirSync(backupDir, { recursive: true });
const report = [];
function log(message) {
  report.push(message);
  console.log(message);
}
if (!fs.existsSync(target)) {
  log('# Blog XSS Patch Report');
  log('');
  log('Target file not found: app/blog/[slug]/page.tsx');
  fs.writeFileSync(reportPath, report.join('\n') + '\n', 'utf8');
  process.exit(0);
}
if (!fs.existsSync(component)) {
  log('# Blog XSS Patch Report');
  log('');
  log('SanitizedHtml component not found. Cannot patch safely.');
  fs.writeFileSync(reportPath, report.join('\n') + '\n', 'utf8');
  process.exit(0);
}
const original = fs.readFileSync(target, 'utf8');
if (!original.includes('dangerouslySetInnerHTML')) {
  log('# Blog XSS Patch Report');
  log('');
  log('No dangerouslySetInnerHTML found in app/blog/[slug]/page.tsx.');
  fs.writeFileSync(reportPath, report.join('\n') + '\n', 'utf8');
  process.exit(0);
}
const importPath = "../../../components/gameport/SanitizedHtml";
const importLine = `import { SanitizedHtml } from '${importPath}';\n`;
const regex = /<(\w+)\s+([^>]*?)dangerouslySetInnerHTML\s*=\s*\{\{\s*__html\s*:\s*([\s\S]*?)\s*\}\}([^>]*?)\s*\/?>(?:\s*<\/\1>)?/gs;
let changed = false;
let next = original.replace(regex, (_match, _tag, pre, expr, post) => {
  changed = true;
  const attrs = `${pre} ${post}`;
  const classMatch = attrs.match(/className\s*=\s*(?:"([^"]*)"|'([^']*)')/);
  const className = classMatch ? (classMatch[1] || classMatch[2]) : '';
  const cleanExpr = expr.trim();
  return `<SanitizedHtml html={${cleanExpr}}${className ? ` className="${className}"` : ''} />`;
});
if (!changed) {
  log('# Blog XSS Patch Report');
  log('');
  log('dangerouslySetInnerHTML exists, but automatic replacement pattern did not match.');
  log('Manual patch required.');
  log('');
  log('```tsx');
  log(original.split(/\r?\n/).slice(0, 80).join('\n'));
  log('```');
  fs.writeFileSync(reportPath, report.join('\n') + '\n', 'utf8');
  process.exit(0);
}
if (!next.includes('SanitizedHtml } from')) {
  const useClient = next.match(/^\s*(['"])use client\1;\s*/);
  if (useClient) {
    next = useClient[0] + importLine + next.slice(useClient[0].length);
  } else {
    next = importLine + next;
  }
}
const backup = path.join(backupDir, `app_blog_slug_page.tsx.${Date.now()}.bak`);
fs.writeFileSync(backup, original, 'utf8');
fs.writeFileSync(target, next, 'utf8');
log('# Blog XSS Patch Report');
log('');
log('Patched: app/blog/[slug]/page.tsx');
log('Backup: .gameport-backups/app_blog_slug_page.tsx.' + Date.now() + '.bak');
log('');
log('Replacement rule:');
log('- any div/span with dangerouslySetInnerHTML={{ __html: EXPR }}');
log('- replaced by <SanitizedHtml html={EXPR} className="..." />');
log('');
log('SanitizedHtml uses lib/security/sanitize.ts and sanitize-html allow-list.');
fs.writeFileSync(reportPath, report.join('\n') + '\n', 'utf8');