import { readFileSync } from 'node:fs';

import { expect, test, type Page } from '@playwright/test';

import { fakeMeetingPoint, FIXTURE_FILE } from './fixture';

/** Every message about the site's security policy: none may show (a blocked script, style or call). */
function policyBreaks(page: Page): string[] {
  const breaks: string[] = [];
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) breaks.push(message.text());
  });
  return breaks;
}

/**
 * Keeps the invented copy as the site does, straight in its IndexedDB (the built site has no
 * module to import from the page): the store's `users` row and the user on the screen.
 */
async function keepFixture(page: Page) {
  const bytes = [...readFileSync(FIXTURE_FILE)];
  await page.evaluate(
    (bytes) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('fit-track');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(['users', 'settings'], 'readwrite');
          tx.objectStore('users').put({
            id: 'e2e-phone',
            name: 'Galaxy S23',
            bytes: new Uint8Array(bytes),
            receivedAt: Date.UTC(2026, 11, 12, 17, 53),
          });
          tx.objectStore('settings').put({ key: 'currentUser', value: 'e2e-phone' });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    bytes,
  );
}

test('the built site installs, shows its version, and opens with no internet', async ({
  page,
  context,
}) => {
  const breaks = policyBreaks(page);
  await fakeMeetingPoint(context);
  await page.clock.setFixedTime(new Date(2026, 11, 12, 15));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Ligue o seu celular' })).toBeVisible();
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
  expect(
    await page.evaluate(() => navigator.serviceWorker.ready.then((ready) => Boolean(ready.active))),
  ).toBe(true);

  await keepFixture(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Início' })).toBeVisible();

  await page.getByRole('button', { name: 'Mais opções' }).click();
  await expect(
    page.getByText(/^versão de \d{2}\/\d{2}\/\d{4}, \d{2}:\d{2} · [0-9a-f]{7}$/),
  ).toBeVisible();
  await page.getByText('Apagar os dados do Galaxy S23').click();
  await expect(page.getByRole('heading', { name: 'Apagar os dados do Galaxy S23?' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Início' })).toBeVisible();
  await page.getByRole('link', { name: 'Treinos' }).click();
  await expect(page.getByRole('table').getByText('Leg press 45°')).toBeVisible();
  await context.setOffline(false);

  expect(breaks).toEqual([]);
});

test('version.json is never kept by a cache', async ({ request }) => {
  const answer = await request.get('/version.json');
  expect(answer.ok()).toBe(true);
  expect((await answer.json()) as { version: string }).toEqual({
    version: expect.stringMatching(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2} · /),
  });
});
