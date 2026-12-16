import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const blogDir = path.join(root, 'app', 'blog');
const componentPath = path.join(root, 'components', 'gameport', 'SanitizedHtml.tsx');
const reportPath = path.join(root, 'gameport-codemod-report.json');
const patched = [];
function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full));
    } else {
      out.push(full);
    }
  }
  return out;
}
function writeReport() {
  fs.writeFileSync(reportPath, JSON.stringify({ patched }, null, 2) + '\n', 'utf8');
}
if (!fs.existsSync(blogDir) || !fs.existsSync(componentPath)) {
  writeReport();
  console.log('Blog codemod skipped: app/blog or SanitizedHtml component not found.');
  process.exit(0);
}
const files = walk(blogDir).filter((file) => /\.(tsx|jsx)$/.test(file));
for (const file of files) {
  const original = fs.readFileSync(file, 'utf8');
  if (!original.includes('dangerouslySetInnerHTML')) {
    continue;
  }
  if (file.includes('SanitizedHtml')) {
    continue;
  }
  const attrRegex = /<(\w+)([^>]*?)\s+dangerouslySetInnerHTML=\{\{\s*__html:\s*([^}]+?)\s*\}\}([^>]*?)\s*\/?>(?:\s*<\/\1>)?/g;
  let changed = false;
  let next = original.replace(attrRegex, (_match, _tag, pre, expr, post) => {
    changed = true;
    const attrs = `${pre} ${post}`;
    const classMatch = attrs.match(/className=(?:"([^"]*)"|'([^']*)')/);
    const className = classMatch ? (classMatch[1] || classMatch[2]) : '';
    return `<SanitizedHtml html={${expr.trim()}}${className ? ` className="${className}"` : ''} />`;
  });
  if (!changed) {
    continue;
  }
  const backup = `${file}.gameport-backup-${Date.now()}`;
  fs.writeFileSync(backup, original, 'utf8');
  const rel = path
    .relative(path.dirname(file), componentPath)
    .replace(/\\/g, '/')
    .replace(/\.tsx$/, '');
  const importPath = rel.startsWith('.') ? rel : `./${rel}`;
  const importLine = `import { SanitizedHtml } from '${importPath}';\n`;
  if (!next.includes('SanitizedHtml')) {
    const directive = next.match(/^\s*(['"])use client\1;\s*/);
    if (directive) {
      next = directive[0] + importLine + next.slice(directive[0].length);
    } else {
      next = importLine + next;
    }
  }
  fs.writeFileSync(file, next, 'utf8');
  patched.push(path.relative(root, file).replace(/\\/g, '/'));
}
writeReport();
if (patched.length === 0) {
  console.log('Blog codemod: no replaceable dangerouslySetInnerHTML patterns found.');
} else {
  console.log('Blog codemod patched files:');
  console.log(patched.join('\n'));
}