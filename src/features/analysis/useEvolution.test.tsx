import { act } from '@testing-library/react-native';
import { AppState, Text, type AppStateStatus } from 'react-native';

import * as analysisQueries from '@/db/repositories/analysisQueries';
import { createPlace, setWorkoutPlace } from '@/db/repositories/places';
import { ALL_PLACES_KEY } from '@/domain/analysis/placeFilter';
import { NO_PLACE_KEY } from '@/domain/places';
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

describe('useEvolution by place', () => {
  /**
   * Bluefit on 10/08 (out of the three months), Smart Fit on 18/11 and 26/11; `extra` adds workouts:
   * `[day, place]` with place `smart`, `blue` or `none`.
   */
  function placedBench(extra: [Date, 'smart' | 'blue' | 'none'][] = []) {
    const bench = evolutionDb('reps');
    const { db, routineId, name } = bench;
    const smart = createPlace(db, 'Smart Fit Centro');
    const blue = createPlace(db, 'Bluefit Savassi');
    const ids = { smart: smart.id, blue: blue.id, none: null };
    const done = (day: Date, where: 'smart' | 'blue' | 'none') => {
      const id = doExercise(db, routineId, name, day, repSets([70, 10]));
      setWorkoutPlace(db, id, ids[where]);
      return id;
    };
    const aug10 = done(new Date(2026, 7, 10, 18), 'blue');
    const nov18 = done(new Date(2026, 10, 18, 18), 'smart');
    const nov26 = done(new Date(2026, 10, 26, 18), 'smart');
    const more = extra.map(([day, where]) => done(day, where));
    return { ...bench, smart: smart.id, blue: blue.id, aug10, nov18, nov26, more };
  }

  const labels = () => latest().places.map((choice) => choice.label);
  const workoutIds = () => latest().sessions.map((session) => session.workoutId);

  it('opens on the place of the newest workout and keeps only its workouts', async () => {
    const { db, exerciseId, blue, smart, nov18, nov26, more } = placedBench([
      [new Date(2026, 10, 5, 18), 'blue'],
    ]);
    const [nov5] = more;

    await renderWithProviders(<Probe id={exerciseId} />, { db });

    expect(latest().places.map((choice) => choice.key)).toEqual([smart, blue, ALL_PLACES_KEY]);
    expect(latest().place).toBe(smart);
    expect(workoutIds()).toEqual([nov18, nov26]);
    expect(latest().points.map((point) => point.workoutId)).toEqual([nov18, nov26]);
    expect(latest().selectedId).toBe(nov26);
    expect(workoutIds()).not.toContain(nov5);
  });

  it('shows every workout under "Todos", and none of another place under one', async () => {
    const { db, exerciseId, blue, aug10, nov18, nov26, more } = placedBench([
      [new Date(2026, 10, 5, 18), 'blue'],
    ]);
    const [nov5] = more;
    await renderWithProviders(<Probe id={exerciseId} />, { db });

    await act(async () => latest().setPlace(ALL_PLACES_KEY));
    expect(latest().place).toBe(ALL_PLACES_KEY);
    expect(workoutIds()).toEqual([aug10, nov5, nov18, nov26]);
    expect(latest().points.map((point) => point.workoutId)).toEqual([nov5, nov18, nov26]);

    await act(async () => latest().setPlace(blue));
    expect(latest().place).toBe(blue);
    // The sessions of the place whatever the period, the points only the ones in it.
    expect(workoutIds()).toEqual([aug10, nov5]);
    expect(latest().points.map((point) => point.workoutId)).toEqual([nov5]);
  });

  it('clears the selection when the place changes', async () => {
    const { db, exerciseId, blue, nov26, more } = placedBench([
      [new Date(2026, 10, 5, 18), 'blue'],
    ]);
    const [nov5] = more;
    await renderWithProviders(<Probe id={exerciseId} />, { db });
    await act(async () => latest().select(null));
    expect(latest().selectedId).toBeNull();

    await act(async () => latest().setPlace(blue));

    expect(latest().selectedId).toBe(nov5);
    expect(latest().selectedId).not.toBe(nov26);
  });

  it('offers only the places with a workout in the period', async () => {
    const { db, exerciseId, smart, blue } = placedBench();
    await renderWithProviders(<Probe id={exerciseId} />, { db });

    // In the three months only Smart Fit: no row, and the place is "Todos".
    expect(latest().places).toEqual([]);
    expect(latest().place).toBe(ALL_PLACES_KEY);
    expect(workoutIds()).toHaveLength(3);

    await act(async () => latest().setPeriod('all'));

    expect(labels()).toEqual(['Smart Fit Centro', 'Bluefit Savassi', 'Todos']);
    expect(latest().places.map((choice) => choice.key)).toEqual([smart, blue, ALL_PLACES_KEY]);
    expect(latest().place).toBe(smart);
  });

  it('goes back to the first place of the row when the chosen one leaves it, and forgets the choice', async () => {
    const { db, exerciseId, blue } = placedBench([[new Date(2026, 10, 28, 18), 'none']]);
    await renderWithProviders(<Probe id={exerciseId} />, { db });
    await act(async () => latest().setPeriod('all'));
    expect(labels()).toEqual(['Sem local', 'Smart Fit Centro', 'Bluefit Savassi', 'Todos']);
    await act(async () => latest().setPlace(blue));
    expect(latest().place).toBe(blue);

    await act(async () => latest().setPeriod('3m'));
    expect(labels()).toEqual(['Sem local', 'Smart Fit Centro', 'Todos']);
    expect(latest().place).toBe(NO_PLACE_KEY);

    await act(async () => latest().setPeriod('all'));
    expect(latest().place).toBe(NO_PLACE_KEY);
  });

  it('keeps the place chosen across a period change while it stays in the row', async () => {
    const { db, exerciseId, smart } = placedBench([[new Date(2026, 10, 28, 18), 'none']]);
    await renderWithProviders(<Probe id={exerciseId} />, { db });
    await act(async () => latest().setPeriod('all'));

    await act(async () => latest().setPlace(smart));
    await act(async () => latest().setPeriod('3m'));

    expect(latest().place).toBe(smart);
  });

  it('keeps "Todos" while there is a row, and forgets it when the row is gone', async () => {
    const { db, exerciseId } = placedBench();
    await renderWithProviders(<Probe id={exerciseId} />, { db });
    await act(async () => latest().setPeriod('all'));
    await act(async () => latest().setPlace(ALL_PLACES_KEY));

    // Six months back from 01/12 is 01/06: Bluefit's workout of 10/08 is still in, so the row stays.
    await act(async () => latest().setPeriod('6m'));
    expect(latest().places).toHaveLength(3);
    expect(latest().place).toBe(ALL_PLACES_KEY);

    await act(async () => latest().setPeriod('1m'));
    expect(latest().places).toEqual([]);
    expect(latest().place).toBe(ALL_PLACES_KEY);

    await act(async () => latest().setPeriod('all'));
    expect(latest().place).toBe(latest().places[0]?.key);
  });

  it('is the same as before for a user who never uses places', async () => {
    const { db, exerciseId, nov11, nov18, nov26 } = benchWorkouts();

    await renderWithProviders(<Probe id={exerciseId} />, { db });
    await act(async () => latest().setPeriod('all'));

    expect(latest().places).toEqual([]);
    expect(latest().place).toBe(ALL_PLACES_KEY);
    expect(workoutIds()).toEqual([nov11, nov18, nov26]);
    expect(latest().points.map((point) => point.workoutId)).toEqual([nov11, nov18, nov26]);
  });
});
