import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { BrowserContext, Page } from '@playwright/test';

/** Where the global setup writes the invented phone copy for the tests. */
export const FIXTURE_FILE = join(tmpdir(), 'fit-track-web-e2e-phone.db');

/**
 * A meeting point that opens rooms and never gets an answer: the QR waits. Given the browser
 * context, it also answers the calls that go through the built site's service worker.
 */
export async function fakeMeetingPoint(page: Pick<Page, 'route'> | Pick<BrowserContext, 'route'>) {
  await page.route('**/api/room', (route) =>
    route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ id: 'a'.repeat(32), key: 'b'.repeat(32) }),
    }),
  );
  await page.route('**/api/room/*/offer', (route) => route.fulfill({ status: 204 }));
  await page.route('**/api/room/*/answer', (route) => route.fulfill({ status: 204 }));
}
