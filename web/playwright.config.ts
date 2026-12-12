import { defineConfig, devices } from '@playwright/test';

/**
 * The site in a real Chromium, on the Vite dev server (the pages import the app's code through it).
 * The meeting point is faked per test; nothing goes to the network. Invented data only.
 */
export default defineConfig({
  testDir: 'e2e',
  reporter: 'list',
  globalSetup: './e2e/globalSetup.ts',
  use: { baseURL: 'http://127.0.0.1:4174' },
  webServer: {
    command: 'pnpm exec vite --port 4174 --strictPort --host 127.0.0.1',
    url: 'http://127.0.0.1:4174',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 760 } },
    },
  ],
});
