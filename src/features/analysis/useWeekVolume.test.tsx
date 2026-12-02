import { act } from '@testing-library/react-native';
import { AppState, Text, type AppStateStatus } from 'react-native';

import * as analysisQueries from '@/db/repositories/analysisQueries';
import { listErrors } from '@/errors/errorLog';
import { finishTestWorkout } from '@/testing/analysisFixtures';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { exerciseDraft, saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { resetScreenFocus, setScreenFocused } from '@/testing/screenFocus';

import { notifyWorkoutsChanged } from '../workout/useWorkout';
import { useWeekVolume, type WeekVolumeRead } from './useWeekVolume';

jest.mock('expo-router', () => ({
  useFocusEffect:
    jest.requireActual<typeof import('@/testing/screenFocus')>('@/testing/screenFocus')
      .useFocusEffect,
}));

const DO_NOT_FAKE = [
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
] as const;

/** Wednesday 2/12/2026 12:00 unless a test says otherwise. */
function setClock(now: Date): void {
  jest.useFakeTimers({ now: now.getTime(), doNotFake: [...DO_NOT_FAKE] });
}

beforeEach(() => {
  renders.length = 0;
  resetScreenFocus();
  setClock(new Date(2026, 11, 2, 12, 0));
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

/** Every value the hook returned, in render order, so a render that effects have not fixed yet is seen. */
const renders: WeekVolumeRead[] = [];

function latest(): WeekVolumeRead {
  const last = renders[renders.length - 1];
  if (!last) throw new Error('The hook has not rendered');
  return last;
}

function Probe({ chosen }: { chosen: string | null }) {
  const read = useWeekVolume(chosen);
  renders.push(read);
  return <Text>{read.monday}</Text>;
}

function spyOnRead() {
  return jest.spyOn(analysisQueries, 'listWorkSetsBetween');
}

describe('useWeekVolume', () => {
  it('reads this week and the one before when no week is chosen', async () => {
    const spy = spyOnRead();
    const db = seededDb();
    await renderWithProviders(<Probe chosen={null} />, { db });

    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenNthCalledWith(1, db, '2026-11-30', '2026-12-06');
    expect(spy).toHaveBeenNthCalledWith(2, db, '2026-11-23', '2026-11-25');
    expect(latest().monday).toBe('2026-11-30');
    expect(latest().today).toBe('2026-12-02');
    expect(latest().sameWeekday).toBe(true);
    expect(latest().volume).not.toBeNull();
    expect(latest().volume?.workoutCount).toBe(0);
  });

  it('reads the chosen week and the one before it, across a year end', async () => {
    const spy = spyOnRead();
    const db = seededDb();
    await renderWithProviders(<Probe chosen="2025-12-29" />, { db });

    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenNthCalledWith(1, db, '2025-12-29', '2026-01-04');
    expect(spy).toHaveBeenNthCalledWith(2, db, '2025-12-22', '2025-12-28');
    expect(latest().monday).toBe('2025-12-29');
    expect(latest().sameWeekday).toBe(false);
  });

  describe('the week before, up to the same weekday', () => {
    /**
     * The week before: Tue 24/11 1.000 kg, Thu 26/11 500 kg. This week: Mon 30/11 1.200 kg.
     * On a Wednesday only the Tuesday is compared (+200 kg); on a Sunday, both (-300 kg).
     */
    function twoWeeks() {
      const db = seededDb();
      const routineId = saveTestRoutine(db, {
        variations: [{ exercises: [exerciseDraft(db, 'Leg press 45°')] }],
      });
      const day = (date: Date, kilos: number) =>
        finishTestWorkout(db, {
          routineId,
          start: date,
          done: [
            {
              exercise: 'Leg press 45°',
              sets: [{ kind: 'work', loadGrams: kilos * 1000, reps: 10 }],
            },
          ],
        });
      day(new Date(2026, 10, 24, 18, 0), 100);
      day(new Date(2026, 10, 26, 18, 0), 50);
      day(new Date(2026, 10, 30, 18, 0), 120);
      return db;
    }

    it('counts the Tuesday and not the Thursday of the week before on a Wednesday', async () => {
      await renderWithProviders(<Probe chosen={null} />, { db: twoWeeks() });

      expect(latest().sameWeekday).toBe(true);
      expect(latest().volume?.work).toBe(1_200_000);
      expect(latest().volume?.diff).toEqual({
        direction: 'up',
        text: '200 kg',
        spoken: '200 kg a mais',
      });
    });

    it('counts the whole week before on a Sunday', async () => {
      setClock(new Date(2026, 11, 6, 12, 0));
      await renderWithProviders(<Probe chosen={null} />, { db: twoWeeks() });

      expect(latest().sameWeekday).toBe(false);
      expect(latest().volume?.diff).toEqual({
        direction: 'down',
        text: '300 kg',
        spoken: '300 kg a menos',
      });
    });

    it('counts the whole week before a past week, even on a Wednesday', async () => {
      const spy = spyOnRead();
      const db = twoWeeks();
      await renderWithProviders(<Probe chosen="2026-11-23" />, { db });
      expect(spy).toHaveBeenNthCalledWith(2, db, '2026-11-16', '2026-11-22');
      expect(latest().sameWeekday).toBe(false);
    });
  });

  it('reads again on later focus and on a change while focused, not while another screen is on top', async () => {
    const spy = spyOnRead();
    await renderWithProviders(<Probe chosen={null} />, { db: seededDb() });
    expect(spy).toHaveBeenCalledTimes(2);

    await act(async () => setScreenFocused(false));
    await act(async () => notifyWorkoutsChanged());
    expect(spy).toHaveBeenCalledTimes(2);

    await act(async () => setScreenFocused(true));
    expect(spy).toHaveBeenCalledTimes(4);

    await act(async () => notifyWorkoutsChanged());
    expect(spy).toHaveBeenCalledTimes(6);
  });

  it('moves on to the new week on a focus after midnight on Sunday when no week is chosen', async () => {
    setClock(new Date(2026, 11, 6, 23, 50));
    await renderWithProviders(<Probe chosen={null} />, { db: seededDb() });
    expect(latest().monday).toBe('2026-11-30');

    await act(async () => setScreenFocused(false));
    jest.setSystemTime(new Date(2026, 11, 7, 0, 10));
    await act(async () => setScreenFocused(true));

    expect(latest().monday).toBe('2026-12-07');
    expect(latest().today).toBe('2026-12-07');
  });

  it('keeps a chosen week after midnight', async () => {
    setClock(new Date(2026, 11, 6, 23, 50));
    await renderWithProviders(<Probe chosen="2026-11-23" />, { db: seededDb() });
    expect(latest().monday).toBe('2026-11-23');

    await act(async () => setScreenFocused(false));
    jest.setSystemTime(new Date(2026, 11, 7, 0, 10));
    await act(async () => setScreenFocused(true));

    expect(latest().monday).toBe('2026-11-23');
    expect(latest().today).toBe('2026-12-07');
  });

  it('moves on to the new week when the app comes back to the front after midnight on Sunday', async () => {
    let onChange: (state: AppStateStatus) => void = () => {};
    const remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
      if (type === 'change') onChange = listener;
      return { remove };
    });
    setClock(new Date(2026, 11, 6, 23, 50));
    const { unmount } = await renderWithProviders(<Probe chosen={null} />, { db: seededDb() });
    expect(latest().monday).toBe('2026-11-30');

    jest.setSystemTime(new Date(2026, 11, 7, 0, 10));
    await act(async () => onChange('background'));
    expect(latest().monday).toBe('2026-11-30');
    await act(async () => onChange('active'));
    expect(latest().monday).toBe('2026-12-07');
    expect(latest().today).toBe('2026-12-07');

    await unmount();
    expect(remove).toHaveBeenCalled();
  });

  it('does not read again on the app coming back to the front while another screen is on top', async () => {
    let onChange: (state: AppStateStatus) => void = () => {};
    jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
      if (type === 'change') onChange = listener;
      return { remove: jest.fn() };
    });
    const spy = spyOnRead();
    await renderWithProviders(<Probe chosen={null} />, { db: seededDb() });
    expect(spy).toHaveBeenCalledTimes(2);

    await act(async () => setScreenFocused(false));
    await act(async () => onChange('active'));
    expect(spy).toHaveBeenCalledTimes(2);

    await act(async () => setScreenFocused(true));
    expect(spy).toHaveBeenCalledTimes(4);
  });

  it('reports a failed read once and gives no volume', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    spyOnRead().mockImplementation(() => {
      throw new Error('disk full');
    });
    const db = seededDb();
    await renderWithProviders(<Probe chosen={null} />, { db });

    expect(latest().volume).toBeNull();
    expect(latest().sameWeekday).toBe(true);
    expect(latest().monday).toBe('2026-11-30');
    const errors = listErrors(db);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({
      message: 'disk full',
      screen: 'Análises',
      action: 'carregar semana',
    });
  });
});
