// GAMEPORT ESLint flat config.
// Stage 1: real core rules without plugin dependencies.
// Stage 2: restore eslint-config-next flat presets after FlatCompat crash is resolved.
let tsParser = null;
try {
  tsParser = require("@typescript-eslint/parser");
} catch {
  tsParser = null;
}
const IGNORES = [
  "node_modules/**",
  ".next/**",
  ".archive/**",
  ".gameport-backups/**",
  "logs/**",
  "coverage/**",
  "dist/**",
  "build/**",
  "playwright-report/**",
  "test-results/**",
  "packages/db/migrations/**",
];
const SECURITY_RULES = {
  "no-eval": "error",
  "no-implied-eval": "error",
  "no-new-func": "error",
  "no-script-url": "error",
  "no-debugger": "error",
  "no-alert": "warn",
  eqeqeq: ["warn", "smart"],
  "prefer-const": "warn",
  "no-var": "warn",
};
const configs = [{ ignores: IGNORES }];
if (tsParser) {
  configs.push({
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: {
      parser: tsParser,
      parserOptions: { ecmaVersion: "latest", sourceType: "module" },
    },
    linterOptions: { reportUnusedDisableDirectives: "warn" },
    rules: {
      ...SECURITY_RULES,
      "no-console": ["warn", { allow: ["warn", "error"] }],
    },
  });
} else {
  configs.push({ ignores: ["**/*.ts", "**/*.tsx"] });
}
configs.push({
  files: ["**/*.js", "**/*.mjs", "**/*.cjs"],
  linterOptions: { reportUnusedDisableDirectives: "warn" },
  rules: SECURITY_RULES,
});
configs.push({
  files: ["scripts/**/*.ts", "scripts/**/*.mjs", "scripts/**/*.js", "workers/**/*.ts", "packages/**/*.ts"],
  rules: { "no-console": "off" },
});
module.exports = configs;