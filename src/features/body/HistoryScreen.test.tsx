import { fireEvent, screen, within } from '@testing-library/react-native';

import {
  upsertActivities,
  upsertDays,
  upsertHrv,
  upsertNights,
  writeLinks,
} from '@/db/repositories/garmin';
import { createTestDb } from '@/db/testing/createTestDb';
import { activityRow, insertWorkout } from '@/db/testing/garmin';
import type { Db } from '@/db/types';
import { addDays } from '@/domain/planning/calendar';
import type { DayRow, NightRow } from '@/domain/garmin/types';
import { renderWithProviders } from '@/testing/renderWithProviders';

import HistoryScreen from './HistoryScreen';

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: { metric?: string } = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush, back: mockBack }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

const TODAY = '2026-12-10';
const HOUR = 3_600_000;

function at(date: string, hour: number): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y ?? 2026, (m ?? 1) - 1, d ?? 1, hour).getTime();
}

function day(date: string, values: Partial<DayRow>): DayRow {
  return {
    date,
    caloriesTotal: null,
    caloriesActive: null,
    caloriesResting: null,
    steps: null,
    restingHr: null,
    minHr: null,
    maxHr: null,
    bodyBatteryHigh: null,
    bodyBatteryLow: null,
    bodyBatteryLatest: null,
    bodyBatteryCharged: null,
    bodyBatteryDrained: null,
    ...values,
  };
}

function night(date: string, sleepHours: number, score: number): NightRow {
  return {
    date,
    startedAt: at(addDays(date, -1), 23),
    endedAt: at(date, 7),
    sleepSeconds: sleepHours * 3600,
    deepSeconds: null,
    lightSeconds: null,
    remSeconds: null,
    awakeSeconds: null,
    score,
    scoreKey: 'GOOD',
    deepIdealLow: null,
    deepIdealHigh: null,
    lightIdealLow: null,
    lightIdealHigh: null,
    remIdealLow: null,
    remIdealHigh: null,
    avgHr: null,
    awakeCount: null,
    respirationAvg: null,
    respirationLow: null,
    respirationHigh: null,
    sleepNeedMinutes: null,
  } as NightRow;
}

/**
 * Forty days of invented numbers from 31/10; workouts on 01/11 (the first) and every third day.
 * HRV 40 for 30 days back and 50 in the last 7, so the averages of 7 and 30 days differ.
 */
function filled(): Db {
  const db = createTestDb();
  const days: DayRow[] = [];
  const hrv = [];
  for (let back = 0; back < 40; back += 1) {
    const date = addDays(TODAY, -back);
    days.push(
      day(date, {
        restingHr: 54,
        bodyBatteryHigh: 70,
        caloriesTotal: 2500,
        caloriesActive: 500,
        caloriesResting: 2000,
      }),
    );
    hrv.push({
      date,
      hrvLastNight: back === 2 ? 39 : back < 7 ? 50 : 40,
      hrvWeeklyAvg: null,
      hrvBalancedLow: 41,
      hrvBalancedUpper: 52,
      hrvStatus: 'BALANCED',
    });
    if (back % 3 === 0 && back <= 39) {
      insertWorkout(db, { id: `w${back}`, date, startedAt: at(date, 7), endedAt: at(date, 8) });
    }
  }
  upsertDays(db, days);
  upsertHrv(db, hrv);
  upsertNights(db, [night(TODAY, 7, 81), night('2026-12-09', 6.5, 70)]);
  upsertActivities(db, [{ ...activityRow('a0', at(TODAY, 7), at(TODAY, 8)) }]);
  writeLinks(db, new Map([['a0', 'w0']]));
  return db;
}

async function show(db: Db, metric: string) {
  mockParams = { metric };
  await renderWithProviders(<HistoryScreen />, { db });
}

beforeEach(() => {
  mockPush.mockReset();
  mockBack.mockReset();
  jest.useFakeTimers({
    now: at(TODAY, 10),
    doNotFake: [
      'nextTick',
      'setImmediate',
      'clearImmediate',
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'cancelIdleCallback',
      'requestIdleCallback',
      'performance',
    ],
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('HistoryScreen', () => {
  it.each([
    ['recovery', 'Recuperação'],
    ['body-battery', 'Body Battery'],
    ['hrv', 'HRV'],
    ['resting', 'Repouso'],
    ['sleep', 'Sono'],
    ['calories', 'Calorias'],
  ])('titles the history of %s', async (metric, title) => {
    await show(filled(), metric);
    expect(screen.getByText(title)).toBeOnTheScreen();
    expect(screen.getByText('30 dias')).toBeOnTheScreen();
  });

  it('changes the average with the period', async () => {
    await show(filled(), 'hrv');
    const second = () => within(screen.getByTestId('history-second'));
    expect(second().getByText('Média de 30 dias')).toBeOnTheScreen();
    expect(second().getByText('42')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('7 dias'));
    expect(second().getByText('Média de 7 dias')).toBeOnTheScreen();
    expect(second().getByText('48')).toBeOnTheScreen();
    expect(within(screen.getByTestId('history-first')).getByText('50')).toBeOnTheScreen();
  });

  it('says where the HRV of each night sits against its normal band', async () => {
    await show(filled(), 'hrv');
    const list = within(screen.getByTestId('history-list'));
    expect(list.getByText('qui, 10/12')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('history-row-2026-12-08')).getByText('abaixo'),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('history-row-2026-12-09')).getByText('no normal'),
    ).toBeOnTheScreen();
  });

  it('draws the normal band for the HRV', async () => {
    await show(filled(), 'hrv');
    await fireEvent(screen.getByTestId('band-line-chart-area'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 110 } },
    });
    expect(screen.getByTestId('normal-band')).toBeOnTheScreen();
  });

  it('draws no band for the resting heart rate', async () => {
    await show(filled(), 'resting');
    await fireEvent(screen.getByTestId('band-line-chart-area'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 110 } },
    });
    expect(screen.queryByTestId('normal-band')).toBeNull();
  });

  it('draws bars for the calories, and today until the last reading', async () => {
    await show(filled(), 'calories');
    expect(screen.getByTestId('stacked-day-bars')).toBeOnTheScreen();
    expect(screen.getByText('ativas')).toBeOnTheScreen();
    expect(screen.getByText('hoje, 10/12')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('history-row-2026-12-09')).getByText('500 ativas'),
    ).toBeOnTheScreen();
  });

  it('marks the training days under the chart, never before the first workout', async () => {
    await show(filled(), 'resting');
    await fireEvent.press(screen.getByText('3 meses'));
    // Workouts every third day from 01/11 (39 days back) to today: 14 of them.
    expect(screen.getAllByTestId('training-tick')).toHaveLength(14);
    expect(screen.queryByText('qua, 30/10')).toBeNull();
  });

  it('opens a night from the sleep list', async () => {
    await show(filled(), 'sleep');
    expect(within(screen.getByTestId('history-first')).getByText('Esta noite')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('history-row-2026-12-09'));
    expect(mockPush).toHaveBeenCalledWith('/body/night/2026-12-09');
  });

  it('does nothing on a tap on a resting row', async () => {
    await show(filled(), 'resting');
    await fireEvent.press(screen.getByTestId('history-row-2026-12-09'));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('goes back, once, on an unknown number, and draws nothing', async () => {
    await show(createTestDb(), 'steps');
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('30 dias')).toBeNull();
  });

  it('says so when the period has no data', async () => {
    await show(createTestDb(), 'hrv');
    expect(screen.getByText('Nenhum dado do relógio neste período.')).toBeOnTheScreen();
  });
});
