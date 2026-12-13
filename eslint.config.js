const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  globalIgnores([
    'dist/*',
    '.expo/*',
    'coverage/*',
    'node_modules/*',
    // The site's builds and test output.
    'web/dist/*',
    'web/.e2e/*',
    'web/test-results/*',
    'web/playwright-report/*',
    'web/storybook-static/*',
  ]),
  expoConfig,
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    // The Worker's runtime modules exist only inside Cloudflare's runtime.
    files: ['web/worker/**/*.ts'],
    rules: { 'import/no-unresolved': ['error', { ignore: ['^cloudflare:'] }] },
  },
  {
    // Plain JavaScript tests (config plugins) run under Jest too.
    files: ['**/*.test.js'],
    languageOptions: {
      globals: { describe: 'readonly', it: 'readonly', expect: 'readonly' },
    },
  },
]);
