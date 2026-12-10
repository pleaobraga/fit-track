import { fireEvent, screen, within } from '@testing-library/react-native';

import {
  saveNightBattery,
  saveNightHeartRate,
  upsertHrv,
  upsertNights,
} from '@/db/repositories/garmin';
import { createTestDb } from '@/db/testing/createTestDb';
import { insertWorkout } from '@/db/testing/garmin';
import type { Db } from '@/db/types';
import { encodeSamples, NIGHT_STEP_SECONDS } from '@/domain/garmin/heartRate';
import type { NightRow, Reading } from '@/domain/garmin/types';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { colors } from '@/theme/tokens';

import NightScreen from './NightScreen';

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: { date?: string } = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush, back: mockBack }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

const BED = new Date(2026, 11, 9, 23, 40).getTime();
const WAKE = new Date(2026, 11, 10, 6, 52).getTime();
const MIN = 60;
const HOUR = 3_600_000;

/** An invented night of 7 h 12 ending on Thursday 10/12. */
function night(values: Partial<NightRow> = {}): NightRow {
  return {
    date: '2026-12-10',
    startedAt: BED,
    endedAt: WAKE,
    sleepSeconds: 432 * MIN,
    deepSeconds: 88 * MIN,
    lightSeconds: 200 * MIN,
    remSeconds: 104 * MIN,
    awakeSeconds: 20 * MIN,
    score: 82,
    scoreKey: 'GOOD',
    deepIdealLow: 16,
    deepIdealHigh: 33,
    lightIdealLow: 50,
    lightIdealHigh: 64,
    remIdealLow: 21,
    remIdealHigh: 31,
    avgHr: 51,
    awakeCount: 2,
    respirationAvg: 14,
    respirationLow: 11,
    respirationHigh: 18,
    sleepNeedMinutes: 490,
    ...values,
  };
}

function store(db: Db, row: NightRow, heart = true) {
  upsertNights(db, [row]);
  saveNightBattery(db, row.date, { start: 19, end: 71 });
  if (heart && row.startedAt !== null) {
    const readings: Reading[] = [];
    for (let at = row.startedAt; at <= (row.endedAt ?? 0); at += NIGHT_STEP_SECONDS * 1000) {
      readings.push([at, at === row.startedAt + 3 * HOUR ? 46 : 52]);
    }
    saveNightHeartRate(db, row.date, {
      hrStartedAt: row.startedAt,
      hrSamples: encodeSamples(readings, row.startedAt, NIGHT_STEP_SECONDS),
    });
  }
}
async function show(db: Db, date = '2026-12-10') {
  mockParams = { date };
  await renderWithProviders(<NightScreen />, { db });
}

beforeEach(() => {
  mockPush.mockReset();
  mockBack.mockReset();
});

describe('NightScreen', () => {
  it('titles the night by its two days and shows how long and how well he slept', async () => {
    const db = createTestDb();
    store(db, night());
    await show(db);
    expect(screen.getByText('Noite de qua para qui')).toBeOnTheScreen();
    expect(screen.getByText('7 h 12')).toBeOnTheScreen();
    expect(screen.getByText('82')).toBeOnTheScreen();
    expect(screen.getByText('boa')).toBeOnTheScreen();
  });

  it('paints a stage inside its ideal range green and outside it yellow; awake has none', async () => {
    const db = createTestDb();
    store(db, night());
    await show(db);
    const deep = screen.getByTestId('night-ideal-deep');
    expect(within(screen.getByTestId('night-stage-deep')).getByText('20%')).toBeOnTheScreen();
    expect(deep).toHaveTextContent('ideal 16–33%');
    // Light is 46% against 50–64%: outside.
    expect(deep).toHaveStyle({ color: colors.up });
    expect(screen.getByTestId('night-ideal-light')).toHaveStyle({ color: colors.caution });
    expect(screen.getByTestId('night-ideal-awake')).toHaveTextContent('');
  });

  it('shows the numbers of the night and what was missing from the sleep asked', async () => {
    const db = createTestDb();
    store(db, night());
    upsertHrv(db, [
      {
        date: '2026-12-10',
        hrvLastNight: 46,
        hrvWeeklyAvg: null,
        hrvBalancedLow: 41,
        hrvBalancedUpper: 49,
        hrvStatus: 'BALANCED',
      },
    ]);
    await show(db);
    const during = within(screen.getByTestId('night-during'));
    expect(during.getByText('seu normal 41–49')).toBeOnTheScreen();
    expect(during.getByText('+52')).toBeOnTheScreen();
    expect(during.getByText('de 19 a 71')).toBeOnTheScreen();
    expect(during.getByText('de 11 a 18')).toBeOnTheScreen();
    expect(during.getByText('20 min no total')).toBeOnTheScreen();
    expect(within(screen.getByTestId('night-need')).getByText('8 h 10')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('night-need')).getByText(' · faltou 58 min'),
    ).toBeOnTheScreen();
  });

  it('says nothing after the sleep asked when he slept enough', async () => {
    const db = createTestDb();
    store(db, night({ sleepNeedMinutes: 420 }));
    await show(db);
    expect(within(screen.getByTestId('night-need')).getByText('7 h')).toBeOnTheScreen();
    expect(screen.queryByText(/faltou/)).toBeNull();
  });

  it('opens the workout of that day, and has no link on a day without one', async () => {
    const db = createTestDb();
    store(db, night());
    insertWorkout(db, {
      id: 'w1',
      date: '2026-12-10',
      startedAt: new Date(2026, 11, 10, 7, 10).getTime(),
      endedAt: new Date(2026, 11, 10, 8, 5).getTime(),
    });
    await show(db);
    await fireEvent.press(screen.getByText('Treino do dia: Ficha A, 07:10'));
    expect(mockPush).toHaveBeenCalledWith('/analysis/workout/w1');
  });

  it('has no workout link on a rest day', async () => {
    const db = createTestDb();
    store(db, night());
    await show(db);
    expect(screen.queryByTestId('night-workout')).toBeNull();
  });

  it('shows the heart block without a chart before the night heart rate is fetched', async () => {
    const db = createTestDb();
    store(db, night(), false);
    await show(db);
    expect(within(screen.getByTestId('night-heart')).getByText('51')).toBeOnTheScreen();
    expect(screen.queryByTestId('night-heart-chart')).toBeNull();
  });

  it('shows the minimum of the night with its samples', async () => {
    const db = createTestDb();
    store(db, night());
    await show(db);
    expect(within(screen.getByTestId('night-heart')).getByText('· mín. 46')).toBeOnTheScreen();
    expect(screen.getByTestId('night-heart-chart')).toBeOnTheScreen();
  });

  it('shows only the duration, a sentence and the heart rate on a night with no score', async () => {
    const db = createTestDb();
    store(
      db,
      night({
        sleepSeconds: 340 * MIN,
        score: null,
        scoreKey: null,
        deepSeconds: null,
        lightSeconds: null,
        remSeconds: null,
        awakeSeconds: null,
      }),
    );
    await show(db);
    expect(screen.getByText(/^Noite de 5 h 40, sem nota/)).toBeOnTheScreen();
    expect(screen.queryByTestId('stage-strip')).toBeNull();
    expect(screen.queryByTestId('night-during')).toBeNull();
    expect(screen.getByTestId('night-heart')).toBeOnTheScreen();
  });

  it('goes back, once, on an unknown night', async () => {
    await show(createTestDb(), '2026-01-01');
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});
