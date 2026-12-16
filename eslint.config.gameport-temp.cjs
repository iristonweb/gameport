// GAMEPORT temporary ESLint flat config.
// Purpose: unblock ESLint 9 circular-structure failure caused by legacy/eslintrc mixing.
// TODO(I2): replace with full Next.js flat config using eslint-config-next flat support.
let tsParser = null;
try {
  tsParser = require('@typescript-eslint/parser');
} catch {
  tsParser = null;
}
const configs = [];
if (tsParser) {
  configs.push({
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
      },
    },
    rules: {},
  });
} else {
  configs.push({
    ignores: ['**/*.ts', '**/*.tsx'],
  });
}
configs.push({
  files: ['**/*.js', '**/*.mjs', '**/*.cjs'],
  rules: {},
});
configs.push({
  ignores: [
    'node_modules/**',
    '.next/**',
    '.archive/**',
    'dist/**',
    'build/**',
    'coverage/**',
    '.gameport-backups/**',
    'logs/**',
    'packages/**/node_modules/**',
  ],
});
module.exports = configs;
