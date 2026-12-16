import fs from 'node:fs';
const file = 'vercel.json';
let config = {};
if (fs.existsSync(file)) {
  try {
    config = JSON.parse(fs.readFileSync(file, 'utf8')) || {};
  } catch {
    config = {};
  }
}
config.functions = Object.assign({}, config.functions, {
  'app/api/**/*.ts': {
    memory: 1024,
    maxDuration: 30,
  },
});
fs.writeFileSync(file, JSON.stringify(config, null, 2) + '\n', 'utf8');
console.log('vercel.json patched with API function limits.');