import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

import { appVersion, currentCommit } from './scripts/appVersion.ts';
import { previewHeaders } from './scripts/headers.ts';
import { pwaOptions } from './src/pwa.ts';

/**
 * `__APP_VERSION__` and `/version.json`: the version made at every build (scripts/appVersion.ts),
 * "dev" under the dev server, Vitest and Storybook.
 */
function siteVersion(): Plugin {
  let version = 'dev';
  return {
    name: 'site-version',
    config: (_, { command }) => {
      version = command === 'build' ? appVersion(new Date(), currentCommit()) : 'dev';
      return { define: { __APP_VERSION__: JSON.stringify(version) } };
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: `${JSON.stringify({ version })}\n`,
      });
    },
  };
}

/**
 * The site reads the app's database with the app's own code: `@/` is the app's `src/`, as in the
 * app, and `@web/` is the site's own `src/`.
 */
export default defineConfig({
  plugins: [react(), tailwindcss(), siteVersion(), VitePWA(pwaOptions)],
  // React and the other libraries go in chunks of their own, so no file passes 500 kB.
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/,
            },
            { name: 'vendor', test: /node_modules[\\/]/ },
          ],
        },
      },
    },
  },
  // The local preview sends the site's own headers (public/_headers), so the end-to-end tests run
  // under its real policy.
  preview: {
    headers: previewHeaders(
      readFileSync(fileURLToPath(new URL('./public/_headers', import.meta.url)), 'utf8'),
    ),
  },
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
          include: [
            'src/**/*.test.ts',
            'test/**/*.test.ts',
            'worker/**/*.test.ts',
            'scripts/**/*.test.ts',
          ],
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
