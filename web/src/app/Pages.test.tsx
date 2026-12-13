import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { openCopy } from '../data/openCopy';
import { Store } from '../data/store';
import { fixtureCopy } from '../../test/fixtureCopy';
import { sqlJs } from '../../test/appDatabase';
import { Pages } from './App';
import { DataProvider } from './DataProvider';

// No meeting point in these tests: the QR stays "starting" and nothing goes to the network.
vi.mock('../link/roomApi', () => ({ roomApi: () => ({ open: () => new Promise(() => {}) }) }));
vi.mock('../link/browserPeer', () => ({
  browserPeer: () => ({
    offer: () => new Promise(() => {}),
    close: () => {},
    onOpen: null,
    onMessage: null,
    onClose: null,
  }),
}));

let store: Store;
let count = 0;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 12, 15));
  store = new Store(`fit-track-test-${(count += 1)}`);
});
afterEach(async () => {
  vi.useRealTimers();
  await store.delete();
});

async function keep(identity: string, phoneName: string) {
  const copy = openCopy(sqlJs, fixtureCopy(identity));
  if (!copy.ok) throw new Error(copy.detail);
  await store.saveCopy(copy, { identity, phoneName }, new Date(2026, 11, 12, 14, 53).getTime());
  copy.client.close();
}

function show(path = '/') {
  return render(
    <DataProvider store={store} sqlJs={sqlJs}>
      <MemoryRouter initialEntries={[path]}>
        <Pages />
      </MemoryRouter>
    </DataProvider>,
  );
}

const openMenu = (name: RegExp | string) =>
  fireEvent.keyDown(screen.getByRole('button', { name }), { key: 'Enter' });

// The pages are loaded in chunks of their own (React.lazy). Load them once before the tests, so a
// test waits for its page and not for the import of every page on a slow machine.
beforeAll(async () => {
  await Promise.all([import('./DataPages'), import('../pages/FirstPage')]);
}, 30_000);

describe('the site', () => {
  it('shows the first page while no phone is kept', async () => {
    show();
    expect(await screen.findByRole('heading', { name: 'Ligue o seu celular' })).toBeTruthy();
    expect(screen.getByText('Toque em “Abrir no Fit Track”')).toBeTruthy();
  });

  it('shows Início with the week, the last workout and where the data came from', async () => {
    await keep('phone-a', 'Galaxy S23');
    show();
    expect(await screen.findByRole('heading', { name: 'Início' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Usuário: Galaxy S23' })).toBeTruthy();
    expect(screen.getByText('12/12, 14:53')).toBeTruthy();
    expect(screen.getByText('Trabalho da semana').parentElement?.textContent).toContain('1.200 kg');
    expect(screen.getByText('Treinos na semana').parentElement?.textContent).toContain(
      '1 série de trabalho · 7 a 13 dez',
    );
    expect(screen.getAllByText('Ficha A').length).toBeGreaterThan(0);
  });

  it('opens a workout with its sets and the difference to the time before', async () => {
    await keep('phone-a', 'Galaxy S23');
    show('/treinos');
    expect(await screen.findByRole('heading', { name: 'Treinos' })).toBeTruthy();
    const table = await screen.findByRole('table');
    expect(within(table).getByText('Leg press 45°')).toBeTruthy();
    expect(within(table).getByText('vs 03/12')).toBeTruthy();
    expect(within(table).getByText('▲ 200')).toBeTruthy();
    expect(screen.getByText('Trabalho total').parentElement?.textContent).toContain('1.200 kg');
  });

  it('lists every phone and switches between them', async () => {
    await keep('phone-a', 'Galaxy S23');
    await keep('phone-b', 'Redmi Note 15 Pro');
    show();
    await screen.findByRole('button', { name: 'Usuário: Redmi Note 15 Pro' });
    openMenu('Usuário: Redmi Note 15 Pro');
    expect(await screen.findByText('Ligar outro celular')).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByText('Galaxy S23')));
    expect(await screen.findByRole('button', { name: 'Usuário: Galaxy S23' })).toBeTruthy();
  });

  it('renames a phone on this computer only', async () => {
    await keep('phone-a', 'Galaxy S23');
    show();
    openMenu(await screen.findByRole('button', { name: 'Mais opções' }).then(() => 'Mais opções'));
    fireEvent.click(await screen.findByText('Renomear'));
    const field = await screen.findByRole('textbox');
    fireEvent.change(field, { target: { value: 'Galaxy do Pedro' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Salvar' })));
    expect(await screen.findByRole('button', { name: 'Usuário: Galaxy do Pedro' })).toBeTruthy();
    expect(screen.getByText('Trabalho da semana')).toBeTruthy();
  });

  it('wipes only the phone on the screen, and the last one brings back the first page', async () => {
    await keep('phone-a', 'Galaxy S23');
    show();
    openMenu(await screen.findByRole('button', { name: 'Mais opções' }).then(() => 'Mais opções'));
    fireEvent.click(await screen.findByText('Apagar os dados do Galaxy S23'));
    expect(
      await screen.findByRole('heading', { name: 'Apagar os dados do Galaxy S23?' }),
    ).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Apagar' })));
    expect(await screen.findByRole('heading', { name: 'Ligue o seu celular' })).toBeTruthy();
    expect(await store.listUsers()).toEqual([]);
  });
});
