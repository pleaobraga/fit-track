import { defineConfig, devices } from '@playwright/test';

const desktop = { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 760 } };

/**
 * The site in a real Chromium. `dev`: the Vite dev server (the tests reach the app's code through
 * it). `built`: the production build on the preview server, under the site's real headers, with
 * its service worker. The meeting point is faked; nothing goes to the network. Invented data only.
 * The servers listen on [::1]: under WSL a closed port of 127.0.0.1 does not refuse a connection but
 * lets it hang, and Playwright waits minutes before each server is up.
 */
export default defineConfig({
  testDir: 'e2e',
  reporter: 'list',
  globalSetup: './e2e/globalSetup.ts',
  webServer: [
    {
      command: 'pnpm exec vite --port 4174 --strictPort --host ::1',
      url: 'http://[::1]:4174',
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command:
        'pnpm exec vite build --outDir .e2e/dist && pnpm exec vite preview --outDir .e2e/dist --port 4175 --strictPort --host ::1',
      url: 'http://[::1]:4175',
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
  projects: [
    { name: 'dev', testMatch: 'site.spec.ts', use: { ...desktop, baseURL: 'http://[::1]:4174' } },
    {
      name: 'built',
      testMatch: 'built.spec.ts',
      use: { ...desktop, baseURL: 'http://[::1]:4175' },
    },
  ],
});
