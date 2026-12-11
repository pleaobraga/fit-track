import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { sql } from 'drizzle-orm';

import { getGarminState, updateGarminState } from '@/db/repositories/garminState';
import { createTestDb } from '@/db/testing/createTestDb';
import { todayIsoDate } from '@/domain/dates';
import { listErrors } from '@/errors/errorLog';
import { addDays } from '@/domain/planning/calendar';
import { saveKey } from '@/garmin/keyStore';
import { isSyncRunning } from '@/garmin/sync';
import {
  resetGarminConnectedForTests,
  setFastGarminClientsForTests,
} from '@/garmin/useGarminState';
import { clearSecureStore } from '@/testing/secureStore';
import { renderWithProviders } from '@/testing/renderWithProviders';

import BodyScreen from './BodyScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  const { Text: RNText } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
    useRouter: () => ({ push: mockPush, back: jest.fn() }),
    Redirect: ({ href }: { href: string }) => <RNText>{`redirect ${href}`}</RNText>,
  };
});

const mockFetch = jest.fn();
jest.mock('expo/fetch', () => ({ fetch: (...args: unknown[]) => mockFetch(...args) }));

function answer(status: number, body = '') {
  return { status, text: async () => body, arrayBuffer: async () => new ArrayBuffer(0) };
}

/** A Garmin that accepts the key and answers every GET with nothing. */
function garminAnswers() {
  mockFetch.mockImplementation(async (url: string) =>
    url.endsWith('/token') ? answer(200, 'a.b.c') : answer(200, '[]'),
  );
}

const tokenRequests = () => mockFetch.mock.calls.filter(([url]) => String(url).endsWith('/token'));

beforeAll(() => setFastGarminClientsForTests());

beforeEach(() => {
  clearSecureStore();
  resetGarminConnectedForTests();
  mockFetch.mockReset();
  mockPush.mockReset();
});

afterEach(async () => {
  // No sync of one test runs into the next.
  await waitFor(() => expect(isSyncRunning()).toBe(false));
});

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('the Saúde tab', () => {
  it('sends a phone with no key to Configurações › Garmin and asks nothing', async () => {
    await renderWithProviders(<BodyScreen />);
    await waitFor(() => expect(screen.getByText('redirect /settings/garmin')).toBeOnTheScreen());
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('tries one sync on its first opening of the day, and none on the second', async () => {
    await saveKey('invented-key');
    garminAnswers();
    const db = createTestDb();
    const first = await renderWithProviders(<BodyScreen />, { db });
    await waitFor(() => expect(tokenRequests()).toHaveLength(1));
    await waitFor(() => expect(getGarminState(db).lastReason).toBe('ok'));
    await first.unmount();

    await renderWithProviders(<BodyScreen />, { db });
    await settle();
    expect(tokenRequests()).toHaveLength(1);
  });

  it('makes no try on a day that already had a sync, even a failed one', async () => {
    await saveKey('invented-key');
    const db = createTestDb();
    updateGarminState(db, { lastTryAt: Date.now() - 60_000, lastReason: 'offline' });
    await renderWithProviders(<BodyScreen />, { db });
    await settle();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('makes no try with a refused key, and "Atualizar" still asks', async () => {
    await saveKey('invented-key');
    garminAnswers();
    const db = createTestDb();
    updateGarminState(db, { lastTryAt: Date.now() - 2 * 86_400_000, lastReason: 'refused' });
    await renderWithProviders(<BodyScreen />, { db });
    await settle();
    expect(mockFetch).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('body-update'));
    await waitFor(() => expect(tokenRequests()).toHaveLength(1));
  });

  it('says when the data is from, at the top and at the end', async () => {
    await saveKey('invented-key');
    const db = createTestDb();
    const at = new Date();
    at.setHours(8, 31, 0, 0);
    updateGarminState(db, { lastTryAt: Date.now(), lastOkAt: at.getTime() });
    // One stored day, so the tab has something to show.
    db.run(sql`INSERT INTO garmin_days (date, created_at, updated_at)
      VALUES (${todayIsoDate()}, 0, 0)`);
    await renderWithProviders(<BodyScreen />, { db });
    await waitFor(() => expect(screen.getByText('Saúde')).toBeOnTheScreen());
    expect(screen.getByText('atualizado hoje, 08:31')).toBeOnTheScreen();
    expect(screen.getByText('Dados do Garmin · atualizado hoje, 08:31')).toBeOnTheScreen();
  });

  it('starts one sync on "Atualizar", and shows the toast when there is no internet', async () => {
    await saveKey('invented-key');
    const db = createTestDb();
    updateGarminState(db, { lastTryAt: Date.now() });
    mockFetch.mockRejectedValue(new Error('network'));
    await renderWithProviders(<BodyScreen />, { db });
    await waitFor(() => expect(screen.getByText('Atualizar')).toBeOnTheScreen());

    await fireEvent.press(screen.getByTestId('body-update'));

    await waitFor(() => expect(screen.getByText('Sem internet agora.')).toBeOnTheScreen());
    expect(tokenRequests()).toHaveLength(1);
  });

  it('confirms on "Atualizar" when the sync worked', async () => {
    await saveKey('invented-key');
    const db = createTestDb();
    updateGarminState(db, { lastTryAt: Date.now() });
    garminAnswers();
    await renderWithProviders(<BodyScreen />, { db });
    await waitFor(() => expect(screen.getByText('Atualizar')).toBeOnTheScreen());

    await fireEvent.press(screen.getByTestId('body-update'));

    await waitFor(() =>
      expect(screen.getByText('Dados do relógio atualizados.')).toBeOnTheScreen(),
    );
  });

  it('shows the red toast with "Copiar log" for an unexpected answer, and only that one', async () => {
    await saveKey('invented-key');
    const db = createTestDb();
    updateGarminState(db, { lastTryAt: Date.now() });
    mockFetch.mockImplementation(async (url: string) =>
      url.endsWith('/token') ? answer(200, 'a.b.c') : answer(406),
    );
    await renderWithProviders(<BodyScreen />, { db });
    await waitFor(() => expect(screen.getByText('Atualizar')).toBeOnTheScreen());

    await fireEvent.press(screen.getByTestId('body-update'));

    await waitFor(() => expect(screen.getByText('Não deu para atualizar.')).toBeOnTheScreen());
    expect(screen.getByText('Copiar log')).toBeOnTheScreen();
    expect(screen.queryByText('Aconteceu um erro')).toBeNull();
    expect(listErrors(db)).toHaveLength(1);
    expect(listErrors(db)[0]?.message).toContain('answered 406');
  });

  it('dims "Atualizar" and says "Buscando…" while a sync runs', async () => {
    await saveKey('invented-key');
    const db = createTestDb();
    updateGarminState(db, { lastTryAt: Date.now() });
    let release: (value: unknown) => void = () => undefined;
    mockFetch.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = () => resolve(answer(401));
        }),
    );
    await renderWithProviders(<BodyScreen />, { db });
    await waitFor(() => expect(screen.getByText('Atualizar')).toBeOnTheScreen());
    await fireEvent.press(screen.getByTestId('body-update'));
    await waitFor(() => expect(screen.getByText('Buscando…')).toBeOnTheScreen());
    expect(screen.getByTestId('body-update')).toBeDisabled();
    expect(screen.getByText('buscando os dados do relógio…')).toBeOnTheScreen();
    expect(screen.getByText('Buscando os dados do relógio…')).toBeOnTheScreen();
    await act(async () => release(null));
    await waitFor(() => expect(screen.getByText('Atualizar')).toBeOnTheScreen());
  });

  it('shows no notice about the key when there is nothing to say', async () => {
    await saveKey('invented-key');
    const db = createTestDb();
    updateGarminState(db, { lastTryAt: Date.now(), keyEndsOn: addDays(todayIsoDate(), 30) });
    await renderWithProviders(<BodyScreen />, { db });
    await waitFor(() => expect(screen.getByText('Saúde')).toBeOnTheScreen());
    expect(screen.queryByTestId('key-notice')).toBeNull();
  });

  it('says at the top when the key was refused, and opens the change of key', async () => {
    await saveKey('invented-key');
    const db = createTestDb();
    updateGarminState(db, {
      lastTryAt: Date.now(),
      lastReason: 'refused',
      keyEndsOn: addDays(todayIsoDate(), 3),
    });
    await renderWithProviders(<BodyScreen />, { db });
    await waitFor(() =>
      expect(screen.getByText('A Garmin não aceitou a chave.')).toBeOnTheScreen(),
    );
    expect(screen.getByText('Trocar a chave')).toBeOnTheScreen();
    expect(screen.queryByText('A chave vence em 3 dias.')).toBeNull();
    await fireEvent.press(screen.getByTestId('key-notice'));
    expect(mockPush).toHaveBeenCalledWith('/settings/garmin?trocar=1');
  });

  it('says at the top when the key is in its last week, and when it is past', async () => {
    await saveKey('invented-key');
    const db = createTestDb();
    updateGarminState(db, { lastTryAt: Date.now(), keyEndsOn: addDays(todayIsoDate(), 3) });
    const first = await renderWithProviders(<BodyScreen />, { db });
    await waitFor(() => expect(screen.getByText('A chave vence em 3 dias.')).toBeOnTheScreen());
    await first.unmount();

    const ended = addDays(todayIsoDate(), -2);
    const [, month, day] = ended.split('-');
    updateGarminState(db, { keyEndsOn: ended });
    await renderWithProviders(<BodyScreen />, { db });
    await waitFor(() =>
      expect(screen.getByText(`A chave venceu em ${day}/${month}.`)).toBeOnTheScreen(),
    );
  });
});
