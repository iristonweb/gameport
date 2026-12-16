import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const statePath = path.join(root, '.gameport-backups', 'i1-state.json');
if (!fs.existsSync(statePath)) {
  console.log('No I1 state file found. Nothing to restore.');
  process.exit(0);
}
const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
const backups = state.backups || {};
for (const [rel, bak] of Object.entries(backups)) {
  const full = path.join(root, rel);
  if (!fs.existsSync(bak)) {
    console.log('Missing backup: ' + bak);
    continue;
  }
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.copyFileSync(bak, full);
  console.log('Restored: ' + rel);
}
console.log('I1 rollback completed.');