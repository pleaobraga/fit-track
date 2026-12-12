import { fileURLToPath, URL } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/**
 * The site reads the app's database with the app's own code: `@/` is the app's `src/`, as in the
 * app, and `@web/` is the site's own `src/`.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@web': fileURLToPath(new URL('./src', import.meta.url)),
      '@': fileURLToPath(new URL('../src', import.meta.url)),
    },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'test/**/*.test.{ts,tsx}', 'worker/**/*.test.ts'],
    environment: 'node',
    // The app's ids come from expo-crypto, a native module; in the site's tests, from Node.
    alias: { 'expo-crypto': fileURLToPath(new URL('./test/expoCrypto.ts', import.meta.url)) },
  },
});
