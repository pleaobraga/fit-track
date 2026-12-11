import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { upsertActivities, writeLinks } from '@/db/repositories/garmin';
import { updateGarminState } from '@/db/repositories/garminState';
import { createTestDb } from '@/db/testing/createTestDb';
import { activityRow, insertWorkout } from '@/db/testing/garmin';
import { saveKey } from '@/garmin/keyStore';
import { isSyncRunning } from '@/garmin/sync';
import {
  resetGarminConnectedForTests,
  setFastGarminClientsForTests,
} from '@/garmin/useGarminState';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { clearSecureStore } from '@/testing/secureStore';

import { WatchRow } from './WatchRow';

const mockPush = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});
const mockFetch = jest.fn();
jest.mock('expo/fetch', () => ({ fetch: (...args: unknown[]) => mockFetch(...args) }));

function answer(status: number, body = '') {
  return { status, text: async () => body, arrayBuffer: async () => new ArrayBuffer(0) };
}

beforeAll(() => setFastGarminClientsForTests());
beforeEach(() => {
  clearSecureStore();
  resetGarminConnectedForTests();
  mockFetch.mockReset();
  mockPush.mockReset();
});
afterEach(async () => {
  await waitFor(() => expect(isSyncRunning()).toBe(false));
});

const H = 3_600_000;

/** A workout that ended `hoursAgo` hours ago, with or without its activity. */
function setUp(hoursAgo: number, activity: Partial<ReturnType<typeof activityRow>> | null) {
  const db = createTestDb();
  const endedAt = Date.now() - hoursAgo * H;
  const workout = {
    id: 'w1',
    status: 'completed' as const,
    timesKnown: true,
    startedAt: endedAt - H,
    endedAt,
  };
  insertWorkout(db, { ...workout, date: '2026-12-08' });
  if (activity !== null) {
    upsertActivities(db, [{ ...activityRow('a1', workout.startedAt, endedAt), ...activity }]);
    writeLinks(db, new Map([['a1', 'w1']]));
  }
  return { db, workout };
}

describe('WatchRow', () => {
  it('shows the heart rate and calories, and opens the analysis on Do relógio', async () => {
    await saveKey('invented-key');
    const { db, workout } = setUp(30, { averageHr: 111, calories: 2345 });
    await renderWithProviders(<WatchRow workout={workout} />, { db });
    await waitFor(() => expect(screen.getByTestId('watch-row')).toBeOnTheScreen());
    expect(screen.getByText('111')).toBeOnTheScreen();
    expect(screen.getByText('2.345')).toBeOnTheScreen();
    expect(screen.queryByText('h')).toBeNull();
    await fireEvent.press(screen.getByTestId('watch-row'));
    expect(mockPush).toHaveBeenCalledWith('/analysis/workout/w1?at=watch');
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('shows nothing on a phone with no key', async () => {
    const { db, workout } = setUp(1, { averageHr: 111, calories: 452 });
    await renderWithProviders(<WatchRow workout={workout} />, { db });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByTestId('watch-row')).toBeNull();
    expect(screen.queryByTestId('watch-row-waiting')).toBeNull();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('shows nothing for a workout done without the watch, a day later', async () => {
    await saveKey('invented-key');
    const { db, workout } = setUp(25, null);
    await renderWithProviders(<WatchRow workout={workout} />, { db });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByTestId('watch-row-waiting')).toBeNull();
  });

  it('waits for the watch, asks only on "Buscar", and says when it is still not there', async () => {
    await saveKey('invented-key');
    const { db, workout } = setUp(1, null);
    updateGarminState(db, { connectedAt: 1 });
    mockFetch.mockImplementation(async (url: string) =>
      url.endsWith('/token') ? answer(200, 'a.b.c') : answer(200, '[]'),
    );
    await renderWithProviders(<WatchRow workout={workout} />, { db });
    await waitFor(() =>
      expect(screen.getByText('Esperando os dados do relógio')).toBeOnTheScreen(),
    );
    expect(mockFetch).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('watch-row-fetch'));

    await waitFor(() =>
      expect(
        screen.getByText('O relógio ainda não mandou este treino ao Garmin Connect.'),
      ).toBeOnTheScreen(),
    );
    expect(mockFetch.mock.calls.filter(([url]) => String(url).endsWith('/token'))).toHaveLength(1);
    expect(screen.getByText('Esperando os dados do relógio')).toBeOnTheScreen();
  });

  it('shows the red toast with "Copiar log" when "Buscar" gets an unexpected answer', async () => {
    await saveKey('invented-key');
    const { db, workout } = setUp(1, null);
    updateGarminState(db, { connectedAt: 1 });
    mockFetch.mockImplementation(async (url: string) =>
      url.endsWith('/token') ? answer(200, 'a.b.c') : answer(500),
    );
    await renderWithProviders(<WatchRow workout={workout} />, { db });
    await waitFor(() =>
      expect(screen.getByText('Esperando os dados do relógio')).toBeOnTheScreen(),
    );

    await fireEvent.press(screen.getByTestId('watch-row-fetch'));

    await waitFor(() => expect(screen.getByText('Não deu para atualizar.')).toBeOnTheScreen());
    expect(screen.getByText('Copiar log')).toBeOnTheScreen();
  });
});
