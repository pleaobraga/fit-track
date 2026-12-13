import { readFileSync } from 'node:fs';

import { expect, test, type Page } from '@playwright/test';

import { FIXTURE_FILE } from './fixture';

/** A meeting point that opens rooms and never gets an answer: the QR waits. */
async function fakeMeetingPoint(page: Page) {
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

/** Keeps the invented copy in this browser, as a link with the phone would. */
async function keepFixture(page: Page) {
  const bytes = [...readFileSync(FIXTURE_FILE)];
  await page.evaluate(async (bytes) => {
    // Modules of the dev server, in the page: the same code a link with the phone runs.
    const site = (path: string) => import(path) as Promise<Record<string, never>>;
    const { Store } = (await site(
      '/src/data/store.ts',
    )) as unknown as typeof import('../src/data/store');
    const { openCopy } = (await site(
      '/src/data/openCopy.ts',
    )) as unknown as typeof import('../src/data/openCopy');
    const { loadSqlJs } = (await site(
      '/src/data/sqlJs.ts',
    )) as unknown as typeof import('../src/data/sqlJs');
    const copy = openCopy(await loadSqlJs(), new Uint8Array(bytes));
    if (!copy.ok) throw new Error(copy.detail);
    await new Store().saveCopy(
      copy,
      { identity: copy.identity, phoneName: 'Galaxy S23' },
      new Date(2026, 11, 12, 14, 53).getTime(),
    );
  }, bytes);
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 12, 15));
  await fakeMeetingPoint(page);
});

test('the first page shows the QR and the three steps', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Ligue o seu celular' })).toBeVisible();
  await expect(page.getByText('Esperando o celular')).toBeVisible();
  await expect(page.locator('[data-qr]')).toBeVisible();
});

test('a kept copy opens Início, then Treinos, and Apagar brings back the first page', async ({
  page,
}) => {
  await page.goto('/');
  await keepFixture(page);
  await page.reload();

  await expect(page.getByRole('heading', { name: 'Início' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Usuário: Galaxy S23' })).toBeVisible();
  await expect(page.getByText('1 série de trabalho · 7 a 13 dez')).toBeVisible();

  await page.getByRole('link', { name: 'Treinos' }).click();
  await expect(page.getByRole('heading', { name: 'Treinos' })).toBeVisible();
  const table = page.getByRole('table');
  await expect(table.getByText('Leg press 45°')).toBeVisible();
  await expect(table.getByText('vs 03/12')).toBeVisible();

  await page.getByRole('button', { name: 'Mais opções' }).click();
  await page.getByText('Apagar os dados do Galaxy S23').click();
  await page.getByRole('button', { name: 'Apagar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Ligue o seu celular' })).toBeVisible();
});

test('nothing on the pages scrolls with a visible bar', async ({ page }) => {
  await page.goto('/');
  await keepFixture(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Início' })).toBeVisible();
  const bars = await page.evaluate(
    () =>
      [...document.querySelectorAll('*')].filter((el) => {
        const style = getComputedStyle(el);
        return (
          el.scrollHeight > el.clientHeight &&
          el.clientWidth < el.getBoundingClientRect().width - 1 &&
          style.scrollbarWidth !== 'none'
        );
      }).length,
  );
  expect(bars).toBe(0);
});
