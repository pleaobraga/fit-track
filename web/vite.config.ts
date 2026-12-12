import { fileURLToPath, URL } from 'node:url';

import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

/**
 * The site reads the app's database with the app's own code: `@/` is the app's `src/`, as in the
 * app, and `@web/` is the site's own `src/`.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // `pnpm dev` only: /api goes to `wrangler dev`, as from the site's own origin (the Worker refuses others).
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8799',
        changeOrigin: true,
        headers: { origin: 'http://127.0.0.1:8799' },
      },
    },
  },
  resolve: {
    alias: {
      '@web': fileURLToPath(new URL('./src', import.meta.url)),
      // A native module the app's database code imports to make ids; the site's is the browser's.
      'expo-crypto': fileURLToPath(new URL('./src/shims/expoCrypto.ts', import.meta.url)),
      '@': fileURLToPath(new URL('../src', import.meta.url)),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['src/**/*.test.ts', 'test/**/*.test.ts', 'worker/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['src/**/*.test.tsx'],
          setupFiles: ['test/setupDom.ts'],
        },
      },
      {
        // Every story rendered in a real Chromium, with its play steps and the a11y check.
        extends: true,
        plugins: [
          storybookTest({ configDir: fileURLToPath(new URL('./.storybook', import.meta.url)) }),
        ],
        test: {
          name: 'storybook',
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
});
