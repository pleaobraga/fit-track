import { act } from '@testing-library/react-native';
import { AppState, Text, type AppStateStatus } from 'react-native';

import * as analysisQueries from '@/db/repositories/analysisQueries';
import { listErrors } from '@/errors/errorLog';
import {
  benchWorkouts,
  doExercise,
  evolutionDb,
  repSets,
  timeSets,
} from '@/testing/evolutionFixtures';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { seededDb } from '@/testing/routineFixtures';
import { resetScreenFocus, setScreenFocused } from '@/testing/screenFocus';

import { notifyWorkoutsChanged } from '../workout/useWorkout';
import { useEvolution, type Evolution } from './useEvolution';

jest.mock('expo-router', () => ({
  useFocusEffect:
    jest.requireActual<typeof import('@/testing/screenFocus')>('@/testing/screenFocus')
      .useFocusEffect,
}));

beforeEach(() => {
  renders.length = 0;
  resetScreenFocus();
  jest.useFakeTimers({
    now: new Date(2026, 11, 1, 12, 0).getTime(),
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
  jest.restoreAllMocks();
  jest.useRealTimers();
});

/** Every value the hook returned, in render order, so a render that effects have not fixed yet is seen. */
const renders: Evolution[] = [];

function latest(): Evolution {
  const last = renders[renders.length - 1];
  if (!last) throw new Error('The hook has not rendered');
  return last;
}

function Probe({ id, today }: { id: string; today?: string }) {
  const evolution = useEvolution(id, today);
  renders.push(evolution);
  return <Text>{evolution.exercise?.name ?? 'none'}</Text>;
}

const dates = () => latest().points.map((point) => point.date);

describe('useEvolution', () => {
  it('opens on three months, the charts view, the measure of the register and the latest workout selected', async () => {
    const { db, exerciseId, nov11, nov18, nov26 } = benchWorkouts();

    await renderWithProviders(<Probe id={exerciseId} />, { db });

    const evolution = latest();
    expect(evolution.exercise).toEqual({
      id: exerciseId,
      name: 'Supino reto',
      groupName: 'Peito',
      measure: 'reps',
      loadType: 'total',
    });
    expect(evolution.failed).toBe(false);
    // The clock stands on 2026-12-01 when no day is given.
    expect(evolution.today).toBe('2026-12-01');
    expect(evolution.period).toBe('3m');
    expect(evolution.view).toBe('charts');
    expect(evolution.measures).toEqual(['reps']);
    expect(evolution.measure).toBe('reps');
    expect(evolution.sessions.map((session) => session.workoutId)).toEqual([nov11, nov18, nov26]);
    expect(evolution.points.map((point) => point.workoutId)).toEqual([nov11, nov18, nov26]);
    expect(evolution.usual).toBe(1);
    expect(evolution.selectedId).toBe(nov26);
  });

  it('counts the period back from the day it is given', async () => {
    const { db, exerciseId } = benchWorkouts();

    await renderWithProviders(<Probe id={exerciseId} today="2026-12-15" />, { db });

    expect(latest().today).toBe('2026-12-15');
    // Three months back from 15/12 is 15/09, and a month back is 15/11.
    expect(dates()).toEqual(['2026-11-11', '2026-11-18', '2026-11-26']);
    await act(async () => latest().setPeriod('1m'));
    expect(dates()).toEqual(['2026-11-18', '2026-11-26']);
  });

  it('changes the period and selects the latest workout again', async () => {
    const { db, exerciseId, nov11, nov18, nov26 } = benchWorkouts();
    await renderWithProviders(<Probe id={exerciseId} today="2026-12-15" />, { db });

    await act(async () => latest().select(nov11));
    expect(latest().selectedId).toBe(nov11);
    // The workout is still inside the period, and the selection goes back to the latest anyway.
    await act(async () => latest().setPeriod('6m'));
    expect(latest().period).toBe('6m');
    expect(latest().selectedId).toBe(nov26);

    // One that leaves the period never stays selected.
    await act(async () => latest().select(nov18));
    await act(async () => latest().setPeriod('1m'));
    expect(dates()).toEqual(['2026-11-18', '2026-11-26']);
    expect(latest().selectedId).toBe(nov26);
  });

  it('selects no workout when the period has none, and clears or sets the selection on request', async () => {
    const { db, exerciseId, nov18, nov26 } = benchWorkouts();
    await renderWithProviders(<Probe id={exerciseId} today="2027-03-01" />, { db });
    expect(latest().points).toEqual([]);
    expect(latest().selectedId).toBeNull();
    expect(latest().measure).toBe('reps');

    await act(async () => latest().setPeriod('all'));
    expect(latest().selectedId).toBe(nov26);
    await act(async () => latest().select(null));
    expect(latest().selectedId).toBeNull();
    await act(async () => latest().select(nov18));
    expect(latest().selectedId).toBe(nov18);
    // A workout that is not among the points is not a selection.
    await act(async () => latest().select('not-a-workout'));
    expect(latest().selectedId).toBe(nov26);
  });

  it('changes the view', async () => {
    const { db, exerciseId } = benchWorkouts();
    await renderWithProviders(<Probe id={exerciseId} />, { db });

    await act(async () => latest().setView('numbers'));

    expect(latest().view).toBe('numbers');
  });

  describe('with sets by repetitions and by time', () => {
    /** 11/11 by repetitions and 26/11 by time, of an exercise registered by repetitions. */
    function mixed() {
      const bench = evolutionDb('reps');
      const reps = doExercise(
        bench.db,
        bench.routineId,
        bench.name,
        new Date(2026, 10, 11, 18),
        repSets([70, 10]),
      );
      const time = doExercise(
        bench.db,
        bench.routineId,
        bench.name,
        new Date(2026, 10, 26, 18),
        timeSets(45),
      );
      return { ...bench, reps, time };
    }

    it('offers both measures, opens on the one of the register and changes to the other', async () => {
      const { db, exerciseId, reps, time } = mixed();
      await renderWithProviders(<Probe id={exerciseId} />, { db });

      expect(latest().measures).toEqual(['reps', 'time']);
      expect(latest().measure).toBe('reps');
      expect(latest().points.map((point) => point.workoutId)).toEqual([reps]);
      expect(latest().selectedId).toBe(reps);

      await act(async () => latest().setMeasure('time'));

      expect(latest().measure).toBe('time');
      expect(latest().points.map((point) => point.workoutId)).toEqual([time]);
      expect(latest().selectedId).toBe(time);
    });

    it('falls back to the measure that has points in the period', async () => {
      const { db, exerciseId, time } = mixed();
      // A month back from 20/12 is 20/11: only the workout by time is left.
      await renderWithProviders(<Probe id={exerciseId} today="2026-12-20" />, { db });
      expect(latest().measures).toEqual(['reps', 'time']);

      await act(async () => latest().setPeriod('1m'));

      expect(latest().measures).toEqual(['time']);
      expect(latest().measure).toBe('time');
      expect(latest().points.map((point) => point.workoutId)).toEqual([time]);
      // With both back in the period, the measure of the register is the one it opens on again.
      await act(async () => latest().setPeriod('3m'));
      expect(latest().measure).toBe('reps');
    });

    it('remembers the measure chosen while the screen lives, also across a period without it', async () => {
      const bench = evolutionDb('reps');
      doExercise(bench.db, bench.routineId, bench.name, new Date(2026, 10, 11, 18), timeSets(45));
      doExercise(
        bench.db,
        bench.routineId,
        bench.name,
        new Date(2026, 10, 26, 18),
        repSets([70, 10]),
      );
      await renderWithProviders(<Probe id={bench.exerciseId} today="2026-12-20" />, {
        db: bench.db,
      });
      await act(async () => latest().setMeasure('time'));
      expect(latest().measure).toBe('time');

      // A month back from 20/12 is 20/11: only the repetitions are left.
      await act(async () => latest().setPeriod('1m'));
      expect(latest().measures).toEqual(['reps']);
      expect(latest().measure).toBe('reps');

      // Back where both have points, the choice is still the person's.
      await act(async () => latest().setPeriod('3m'));
      expect(latest().measures).toEqual(['reps', 'time']);
      expect(latest().measure).toBe('time');
    });

    it('opens on the time of an exercise registered by time', async () => {
      const bench = evolutionDb('time');
      doExercise(bench.db, bench.routineId, bench.name, new Date(2026, 10, 26, 18), timeSets(45));

      await renderWithProviders(<Probe id={bench.exerciseId} />, { db: bench.db });

      expect(latest().exercise?.measure).toBe('time');
      expect(latest().measures).toEqual(['time']);
      expect(latest().measure).toBe('time');
    });
  });

  it('reads once when it opens, and again on later focus and on a change while focused', async () => {
    const { db, exerciseId } = benchWorkouts();
    const read = jest.spyOn(analysisQueries, 'listExerciseSessions');
    await renderWithProviders(<Probe id={exerciseId} today="2026-12-15" />, { db });
    expect(read).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledWith(db, exerciseId);

    // Choices do not read.
    await act(async () => latest().setPeriod('1m'));
    await act(async () => latest().setView('numbers'));
    expect(read).toHaveBeenCalledTimes(1);

    await act(async () => setScreenFocused(false));
    await act(async () => notifyWorkoutsChanged());
    expect(read).toHaveBeenCalledTimes(1);
    await act(async () => setScreenFocused(true));
    expect(read).toHaveBeenCalledTimes(2);

    await act(async () => notifyWorkoutsChanged());
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('shows a workout that ended while another screen was on top', async () => {
    const { db, exerciseId, routineId, name } = benchWorkouts();
    await renderWithProviders(<Probe id={exerciseId} today="2026-12-15" />, { db });
    expect(latest().points).toHaveLength(3);

    await act(async () => setScreenFocused(false));
    const added = doExercise(db, routineId, name, new Date(2026, 10, 28, 18), repSets([80, 5]));
    await act(async () => setScreenFocused(true));

    expect(latest().points).toHaveLength(4);
    expect(latest().selectedId).toBe(added);
  });

  it('reads again when the app comes back to the front, so today follows midnight', async () => {
    let onChange: (state: AppStateStatus) => void = () => {};
    const remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
      if (type === 'change') onChange = listener;
      return { remove };
    });
    const { db, exerciseId } = benchWorkouts();
    const { unmount } = await renderWithProviders(<Probe id={exerciseId} />, { db });
    expect(latest().today).toBe('2026-12-01');

    // The app stays in the background until three months and a bit after the workouts.
    jest.setSystemTime(new Date(2027, 1, 20, 0, 30));
    await act(async () => onChange('background'));
    expect(latest().today).toBe('2026-12-01');
    await act(async () => onChange('active'));
    expect(latest().today).toBe('2027-02-20');
    // Three months back from 20/02/2027 is 20/11/2026.
    expect(dates()).toEqual(['2026-11-26']);

    await unmount();
    expect(remove).toHaveBeenCalled();
  });

  it('says the exercise is missing without calling it a failure', async () => {
    const { db } = await renderWithProviders(<Probe id="nobody" />, { db: seededDb() });

    expect(latest().exercise).toBeNull();
    expect(latest().failed).toBe(false);
    expect(latest().sessions).toEqual([]);
    expect(latest().points).toEqual([]);
    expect(listErrors(db)).toHaveLength(0);
  });

  it('reports a failed read once, with nothing to show', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(analysisQueries, 'listExerciseSessions').mockImplementation(() => {
      throw new Error('disk full');
    });
    const { db, exerciseId } = benchWorkouts();
    await renderWithProviders(<Probe id={exerciseId} />, { db });

    expect(latest().failed).toBe(true);
    expect(latest().exercise).toBeNull();
    expect(latest().points).toEqual([]);
    const errors = listErrors(db);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({
      message: 'disk full',
      screen: 'Evolução',
      action: 'carregar evolução',
    });

    // Choosing does not read again, so it does not report again either.
    await act(async () => latest().setPeriod('1m'));
    expect(listErrors(db)).toHaveLength(1);
  });
});
