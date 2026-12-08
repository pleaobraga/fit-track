import { act, renderHook } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import type { ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DbProvider } from '@/db/DbProvider';
import * as exercisesRepository from '@/db/repositories/exercises';
import { getExercise, setExerciseLoadType } from '@/db/repositories/exercises';
import { savePlaceVariation } from '@/db/repositories/placeRoutines';
import { createPlace, setWorkoutPlace } from '@/db/repositories/places';
import { finishWorkout, pauseWorkout } from '@/db/repositories/workoutLifecycle';
import * as workoutQueries from '@/db/repositories/workoutQueries';
import { completeSet, getWorkout, removeSet } from '@/db/repositories/workouts';
import { exercises, settings } from '@/db/schema';
import type { Db } from '@/db/types';
import type { RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';
import { ErrorSinkRegistration } from '@/errors/ErrorSinkRegistration';
import { listErrors } from '@/errors/errorLog';
import {
  exerciseDraft,
  exerciseId,
  saveTestRoutine,
  seededDb,
  warmupSet,
  workSet,
} from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';
import { ToastProvider } from '@/ui/toast/ToastProvider';

import { useLogSet } from './useLogSet';
import { notifyWorkoutsChanged } from './useWorkout';
import { cooldownClock, resetWriteCooldownForTests, WRITE_COOLDOWN_MS } from './writeCooldown';

// By default every write finds the cooldown over, so tests may record sets one right after the
// other; the tests of the cooldown itself take the clock in their own hands.
let clock: jest.SpyInstance<number, []>;
beforeEach(() => {
  resetWriteCooldownForTests();
  let tick = 0;
  clock = jest
    .spyOn(cooldownClock, 'now')
    .mockImplementation(() => (tick += 2 * WRITE_COOLDOWN_MS));
});
afterEach(() => clock.mockRestore());

// Every focus effect that is mounted, so a test can take the screen out of focus and back: the
// cleanup of an effect is what runs when the screen loses focus.
const mockFocusEffects = new Set<() => void>();
const mockBlurCleanups = new Set<() => void>();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useFocusEffect: (effect: () => void | (() => void)) =>
      useEffect(() => {
        mockFocusEffects.add(effect);
        const cleanup = effect();
        if (cleanup) mockBlurCleanups.add(cleanup);
        return () => {
          mockFocusEffects.delete(effect);
          if (cleanup) mockBlurCleanups.delete(cleanup);
          if (cleanup) cleanup();
        };
      }, [effect]),
  };
});

function wrapperFor(db: Db) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <GestureHandlerRootView>
        <DbProvider db={db}>
          <ToastProvider>
            <ErrorSinkRegistration />
            {children}
          </ToastProvider>
        </DbProvider>
      </GestureHandlerRootView>
    );
  };
}

const setsOf = (db: Db, workoutId: string, position = 0) =>
  getWorkout(db, workoutId)?.exercises[position]?.sets ?? [];

/**
 * An earlier workout of the first exercise, finished: by default 26/11, done as 25 × 10, 70 × 8,
 * 72,5 × 8 and 75 × 6, with no place. `workLoad` replaces the 70 of the first work set, `day` the
 * day (one workout per day) and `placeId` gives it a place. Gives its id.
 */
function finishEarlierWorkout(
  db: Db,
  routineId: string,
  opts: { day?: Date; workLoad?: number; placeId?: string | null } = {},
): string {
  const startedAt = (opts.day ?? new Date(2026, 10, 26, 18)).getTime();
  const id = startTestWorkout(db, { routineId, now: startedAt, placeId: opts.placeId });
  const done = [
    [25_000, 10],
    [opts.workLoad ?? 70_000, 8],
    [72_500, 8],
    [75_000, 6],
  ] as const;
  setsOf(db, id).forEach((set, index) => {
    const [loadGrams, reps] = done[index] ?? [0, 1];
    completeSet(db, set.id, { kind: set.kind, loadGrams, reps }, startedAt + (index + 1) * 60_000);
  });
  finishWorkout(db, id);
  return id;
}

/** A routine whose first exercise has 1 warm-up and 3 work sets, and whose second has 1 work set. */
function saveRemadaRoutine(db: Db): string {
  return saveTestRoutine(db, {
    variations: [
      {
        exercises: [
          exerciseDraft(db, 'Remada curvada com barra', [warmupSet, workSet, workSet, workSet]),
          exerciseDraft(db, 'Voador', [workSet]),
        ],
      },
    ],
  });
}

/** A workout of that routine; with `placeId`, at that place. */
function startWorkout(
  db: Db,
  opts: { afterEarlier?: boolean; placeId?: string | null } = {},
): string {
  const routineId = saveRemadaRoutine(db);
  if (opts.afterEarlier) finishEarlierWorkout(db, routineId);
  return startTestWorkout(db, { routineId, placeId: opts.placeId });
}

async function renderLogSet(db: Db, workoutId: string, position = 0) {
  return renderHook(({ at }: { at: number }) => useLogSet(workoutId, at), {
    wrapper: wrapperFor(db),
    initialProps: { at: position },
  });
}

describe('useLogSet', () => {
  it('opens on the first pending set, with the planned numbers', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startWorkout(db));

    expect(result.current.exercise?.exerciseName).toBe('Remada curvada com barra');
    expect(result.current.kind).toBe('warmup');
    expect(result.current.ordinal).toBe(1);
    expect(result.current.mode).toBe('record');
    expect(result.current.loadGrams).toBe(20_000);
    expect(result.current.reps).toBe(12);
    expect(result.current.items.map((item) => item.label)).toEqual([
      'Aquec. 1',
      'Trab. 1',
      'Trab. 2',
      'Trab. 3',
      'série',
    ]);
  });

  describe('the exercise with every set done', () => {
    async function renderComplete() {
      const db = seededDb();
      const workoutId = startWorkout(db);
      const hook = await renderLogSet(db, workoutId);
      for (let done = 0; done < 4; done += 1) await act(async () => hook.result.current.confirm());
      return { ...hook, db, workoutId };
    }

    it('is complete once every set is done, with no current plate and the dashed plate at the end', async () => {
      const { result, db, workoutId } = await renderComplete();

      const ids = setsOf(db, workoutId).map((set) => set.id);
      expect(result.current.exerciseComplete).toBe(true);
      expect(result.current.items.map((item) => item.key)).toEqual([...ids, 'add']);
      expect(result.current.items.map((item) => item.state)).toEqual([
        'done',
        'done',
        'done',
        'done',
        'add',
      ]);
      expect(result.current.items.some((item) => item.current)).toBe(false);
    });

    it('is complete when the screen opens on an exercise with every set done', async () => {
      const db = seededDb();
      const workoutId = startWorkout(db);
      for (const set of setsOf(db, workoutId)) {
        completeSet(db, set.id, { kind: set.kind, loadGrams: 20_000, reps: 10 });
      }
      const { result } = await renderLogSet(db, workoutId);

      expect(result.current.exerciseComplete).toBe(true);
      expect(result.current.items.at(-1)?.state).toBe('add');
      expect(result.current.items.some((item) => item.current)).toBe(false);
    });

    it('leaves the complete state for one more set, and comes back to it once that set is done', async () => {
      const { result, db, workoutId } = await renderComplete();

      await act(async () => result.current.addSet());
      expect(result.current.exerciseComplete).toBe(false);
      expect(result.current.mode).toBe('record');
      expect(result.current.kind).toBe('work');
      expect(result.current.items.map((item) => item.state)).toEqual([
        'done',
        'done',
        'done',
        'done',
        'pending',
      ]);
      expect(result.current.items.at(-1)?.current).toBe(true);

      await act(async () => result.current.confirm());
      expect(setsOf(db, workoutId)).toHaveLength(5);
      expect(result.current.exerciseComplete).toBe(true);
      expect(result.current.items.at(-1)?.state).toBe('add');
    });

    it('leaves the complete state for the dashed plate, as addSet does', async () => {
      const { result } = await renderComplete();

      await act(async () => result.current.pressItem('add'));

      expect(result.current.exerciseComplete).toBe(false);
      expect(result.current.items.at(-1)?.current).toBe(true);
    });

    it('is not complete while a set is pending, nor while a done set is chosen', async () => {
      const db = seededDb();
      const workoutId = startWorkout(db);
      const { result } = await renderLogSet(db, workoutId);
      expect(result.current.exerciseComplete).toBe(false);

      for (let done = 0; done < 4; done += 1) await act(async () => result.current.confirm());
      expect(result.current.exerciseComplete).toBe(true);

      await act(async () => result.current.pressItem(setsOf(db, workoutId)[1]?.id ?? ''));
      expect(result.current.mode).toBe('correct');
      expect(result.current.exerciseComplete).toBe(false);
    });
  });

  it('keeps what the user adjusted until the selection changes', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startWorkout(db));

    await act(async () => result.current.setLoad(22_500));
    expect(result.current.loadGrams).toBe(22_500);
    expect(result.current.reps).toBe(12);

    const [, work1] = setsOf(db, result.current.workout?.id ?? '');
    await act(async () => result.current.pressItem(work1?.id ?? ''));
    expect(result.current.kind).toBe('work');
    expect(result.current.loadGrams).toBe(80_000);
  });

  it('starts with the comparison hidden on every exercise and never stores it', async () => {
    const db = seededDb();
    const { result, rerender } = await renderLogSet(db, startWorkout(db, { afterEarlier: true }));

    expect(result.current.canToggleLast).toBe(true);
    expect(result.current.showLast).toBe(false);
    expect(result.current.lastLabel).toBeUndefined();
    await act(async () => result.current.toggleLast());
    expect(result.current.showLast).toBe(true);
    expect(result.current.lastLabel).toBe('26/11');
    expect(result.current.items[0]?.last).toEqual({
      measure: 'reps',
      loadType: 'total',
      loadGrams: 25_000,
      reps: 10,
      seconds: null,
    });

    await rerender({ at: 1 });
    expect(result.current.canToggleLast).toBe(false);
    expect(result.current.showLast).toBe(false);
    await rerender({ at: 0 });
    expect(result.current.showLast).toBe(false);
    expect(result.current.lastLabel).toBeUndefined();
    expect(db.select().from(settings).all()).toEqual([]);
  });

  it('labels the column of a workout of today "hoje" and of an ended workout of another day with its date', async () => {
    const db = seededDb();
    const today = await renderLogSet(db, startWorkout(db));
    expect(today.result.current.todayLabel).toBe('hoje');
    await today.unmount();

    const otherDb = seededDb();
    const routineId = saveTestRoutine(otherDb, {
      variations: [{ exercises: [exerciseDraft(otherDb, 'Voador', [workSet])] }],
    });
    const startedAt = new Date(2026, 10, 24, 18).getTime();
    const id = startTestWorkout(otherDb, { routineId, now: startedAt });
    const [set] = setsOf(otherDb, id);
    completeSet(
      otherDb,
      set?.id ?? '',
      { kind: 'work', loadGrams: 30_000, reps: 10 },
      startedAt + 60_000,
    );
    finishWorkout(otherDb, id);
    const ended = await renderLogSet(otherDb, id);

    expect(ended.result.current.todayLabel).toBe('24/11');
  });

  it('fills the numbers from the last time, each set from its own, whatever was done today, with no note', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db, { afterEarlier: true });
    const { result } = await renderLogSet(db, workoutId);
    expect(result.current.loadGrams).toBe(25_000);
    expect(result.current.reps).toBe(10);

    await act(async () => result.current.confirm());
    expect(result.current.kind).toBe('work');
    await act(async () => result.current.setLoad(60_000));
    await act(async () => result.current.confirm());

    // Last time the second work set was 72,5 kg: the 60 kg of the first one today does not move it.
    expect(result.current.ordinal).toBe(2);
    expect(result.current.loadGrams).toBe(72_500);
    expect(result.current).not.toHaveProperty('note');
  });

  it('compares the card with the equivalent set of the last time, and follows + and −', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startWorkout(db, { afterEarlier: true }));

    expect(result.current.lastTime).toEqual({
      lastText: 'última vez 25 kg × 10',
      diffs: [],
      spoken: 'última vez 25 kg, 10 repetições',
    });
    await act(async () => result.current.setLoad(27_500));
    await act(async () => result.current.setReps(9));
    expect(result.current.lastTime.diffs).toEqual([
      { field: 'load', direction: 'up', text: '2,5 kg', spoken: '2,5 kg a mais' },
      { field: 'reps', direction: 'down', text: '1 rep', spoken: '1 repetição a menos' },
    ]);
    await act(async () => result.current.setLoad(25_000));
    expect(result.current.lastTime.diffs.map((diff) => diff.field)).toEqual(['reps']);

    // The next set is compared with its own equivalent: the first work set was 70 × 8.
    await act(async () => result.current.confirm());
    expect(result.current.lastTime.lastText).toBe('última vez 70 kg × 8');
  });

  it('compares with "--" when the exercise has no last time', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startWorkout(db));

    expect(result.current.lastTime).toEqual({
      lastText: 'última vez --',
      diffs: [],
      spoken: 'sem registro da última vez',
    });
    await act(async () => result.current.setLoad(30_000));
    expect(result.current.lastTime.diffs).toEqual([]);
  });

  it('compares an extra set with no equivalent last time with "--"', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startWorkout(db, { afterEarlier: true }));

    await act(async () => result.current.pressItem('add'));
    expect(result.current.kind).toBe('warmup');
    expect(result.current.lastTime.lastText).toBe('última vez --');
  });

  it('compares an extra set and the correction of a done set with their equivalent sets', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db, { afterEarlier: true });
    const { result } = await renderLogSet(db, workoutId);
    const [warmup, , , work3] = setsOf(db, workoutId);

    // Without the third work set, the extra work set takes its place: 75 × 6 last time.
    removeSet(db, work3?.id ?? '');
    await act(async () => notifyWorkoutsChanged());
    for (let done = 0; done < 3; done += 1) await act(async () => result.current.confirm());
    await act(async () => result.current.pressItem('add'));
    expect(result.current.kind).toBe('work');
    expect(result.current.ordinal).toBe(3);
    expect(result.current.lastTime.lastText).toBe('última vez 75 kg × 6');

    // A set that is done is corrected against the same equivalent set.
    await act(async () => result.current.pressItem(warmup?.id ?? ''));
    expect(result.current.mode).toBe('correct');
    expect(result.current.lastTime.lastText).toBe('última vez 25 kg × 10');
    expect(result.current.lastTime.diffs).toEqual([]);
    await act(async () => result.current.setLoad(30_000));
    expect(result.current.lastTime.diffs).toEqual([
      { field: 'load', direction: 'up', text: '5 kg', spoken: '5 kg a mais' },
    ]);
  });

  describe('in a finished workout opened for correction', () => {
    /** Starts and ends a workout of the routine on `day` of November, every set done at `load`. */
    function finishOn(db: Db, routineId: string, day: number, load: number): string {
      const startedAt = new Date(2026, 10, day, 18).getTime();
      const id = startTestWorkout(db, { routineId, now: startedAt });
      setsOf(db, id).forEach((set, index) => {
        completeSet(
          db,
          set.id,
          { kind: set.kind, loadGrams: load, reps: 10 },
          startedAt + (index + 1) * 60_000,
        );
      });
      finishWorkout(db, id);
      return id;
    }
    const routineOf = (db: Db) =>
      saveTestRoutine(db, {
        variations: [
          { exercises: [exerciseDraft(db, 'Remada curvada com barra', [warmupSet, workSet])] },
        ],
      });

    it('compares with the workout before it, never with a newer one', async () => {
      const db = seededDb();
      const routineId = routineOf(db);
      finishOn(db, routineId, 10, 40_000);
      const opened = finishOn(db, routineId, 20, 60_000);
      finishOn(db, routineId, 26, 80_000);
      const { result } = await renderLogSet(db, opened);
      await act(async () => result.current.pressItem(setsOf(db, opened)[0]?.id ?? ''));

      expect(result.current.mode).toBe('correct');
      expect(result.current.lastTime.lastText).toBe('última vez 40 kg × 10');
      expect(result.current.lastTime.diffs).toEqual([
        { field: 'load', direction: 'up', text: '20 kg', spoken: '20 kg a mais' },
      ]);
      // The table under the dumbbells reads the same workout.
      await act(async () => result.current.toggleLast());
      expect(result.current.lastLabel).toBe('10/11');
    });

    it('says "última vez --" when no workout comes before it', async () => {
      const db = seededDb();
      const routineId = routineOf(db);
      const opened = finishOn(db, routineId, 20, 60_000);
      finishOn(db, routineId, 26, 80_000);
      const { result } = await renderLogSet(db, opened);

      expect(result.current.lastTime.lastText).toBe('última vez --');
      expect(result.current.canToggleLast).toBe(false);
    });

    it('leaves a workout in progress comparing with the latest finished one', async () => {
      const db = seededDb();
      const routineId = routineOf(db);
      finishOn(db, routineId, 10, 40_000);
      finishOn(db, routineId, 20, 60_000);
      const running = startTestWorkout(db, {
        routineId,
        now: new Date(2026, 10, 27, 18).getTime(),
      });
      const { result } = await renderLogSet(db, running);

      expect(result.current.lastTime.lastText).toBe('última vez 60 kg × 10');
      expect(result.current.loadGrams).toBe(60_000);
    });
  });

  it('falls back to the first pending set when the selected set is gone', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    const [, , work2] = setsOf(db, workoutId);

    await act(async () => result.current.pressItem(work2?.id ?? ''));
    expect(result.current.ordinal).toBe(2);
    removeSet(db, work2?.id ?? '');
    await act(async () => notifyWorkoutsChanged());

    expect(result.current.items.map((item) => item.label)).toEqual([
      'Aquec. 1',
      'Trab. 1',
      'Trab. 2',
      'série',
    ]);
    expect(result.current.kind).toBe('warmup');
  });

  it('records only one tentative set when confirmed twice before the screen draws again', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);

    await act(async () => result.current.pressItem('add'));
    expect(result.current.mode).toBe('record');
    await act(async () => result.current.setLoad(50_000));
    await act(async () => result.current.setReps(8));
    await act(async () => {
      result.current.confirm();
      result.current.confirm();
    });

    const sets = setsOf(db, workoutId);
    expect(sets).toHaveLength(5);
    expect(sets.filter((set) => set.completedAt !== null)).toHaveLength(1);
  });

  it('ignores every write for the cooldown after one went through, then accepts them again', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    clock.mockReturnValue(10_000);
    await act(async () => result.current.confirm());
    const [first] = setsOf(db, workoutId);

    clock.mockReturnValue(10_000 + WRITE_COOLDOWN_MS - 1);
    await act(async () => result.current.removeSet(first?.id ?? ''));
    expect(setsOf(db, workoutId)).toHaveLength(4);

    clock.mockReturnValue(10_000 + WRITE_COOLDOWN_MS);
    await act(async () => result.current.removeSet(first?.id ?? ''));
    expect(setsOf(db, workoutId).map((set) => set.id)).not.toContain(first?.id);
    expect(setsOf(db, workoutId)).toHaveLength(3);
  });

  it('removes the set under correction and goes back to the set of the turn', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    await act(async () => result.current.confirm());
    const [first, second] = setsOf(db, workoutId);

    await act(async () => result.current.pressItem(first?.id ?? ''));
    expect(result.current.mode).toBe('correct');
    expect(result.current.canRemove).toBe(true);
    expect(result.current.selectedSetId).toBe(first?.id);
    await act(async () => result.current.setLoad(99_000));

    await act(async () => result.current.removeSet(result.current.selectedSetId ?? ''));

    expect(setsOf(db, workoutId).map((set) => set.id)).not.toContain(first?.id);
    expect(setsOf(db, workoutId)).toHaveLength(3);
    expect(result.current.mode).toBe('record');
    expect(result.current.selectedSetId).toBe(second?.id);
    expect(result.current.loadGrams).toBe(80_000);
    expect(listErrors(db)).toEqual([]);
  });

  it('removes a pending set by its id', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    const [, , work2] = setsOf(db, workoutId);

    await act(async () => result.current.removeSet(work2?.id ?? ''));

    expect(setsOf(db, workoutId).map((set) => set.id)).not.toContain(work2?.id);
    expect(setsOf(db, workoutId)).toHaveLength(3);
    expect(result.current.mode).toBe('record');
    expect(result.current.items.map((item) => item.label)).toEqual([
      'Aquec. 1',
      'Trab. 1',
      'Trab. 2',
      'série',
    ]);
  });

  it('cannot remove the only set of an exercise', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId, 1);
    const [only] = setsOf(db, workoutId, 1);

    expect(result.current.canRemove).toBe(false);
    await act(async () => result.current.removeSet(only?.id ?? ''));

    expect(setsOf(db, workoutId, 1)).toHaveLength(1);
    expect(listErrors(db)).toEqual([]);
  });

  it('marks the stored plates as removable, never the dashed or the provisional one', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    const removableOf = () =>
      result.current.items.map((item) => [item.key, item.removable ?? false]);
    const ids = setsOf(db, workoutId).map((set) => set.id);

    // Done or not, every stored set; the dashed plate that offers one more is not one.
    await act(async () => result.current.confirm());
    expect(removableOf()).toEqual([...ids.map((id) => [id, true]), ['add', false]]);

    // The provisional set of "one more" is not stored yet: nothing to remove.
    await act(async () => result.current.pressItem('add'));
    expect(result.current.items.find((item) => item.key === 'tentative')?.removable).toBe(false);
    expect(result.current.items.filter((item) => item.removable)).toHaveLength(ids.length);
  });

  it('marks no plate of the only set of an exercise as removable', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId, 1);

    expect(result.current.items.some((item) => item.removable)).toBe(false);
  });

  it('does nothing for a set that is not in the exercise', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);

    await act(async () => result.current.removeSet('unknown-set'));

    expect(setsOf(db, workoutId)).toHaveLength(4);
    expect(listErrors(db)).toEqual([]);
  });

  it('corrects a done set, changing its kind only when it is saved', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    await act(async () => result.current.confirm());
    const [first] = setsOf(db, workoutId);
    const doneAt = first?.completedAt;
    expect(doneAt).not.toBeNull();

    await act(async () => result.current.pressItem(first?.id ?? ''));
    expect(result.current.mode).toBe('correct');
    expect(result.current.canConfirm).toBe(false);

    await act(async () => result.current.setKind('work'));
    expect(result.current.kind).toBe('work');
    expect(setsOf(db, workoutId)[0]?.kind).toBe('warmup');
    expect(result.current.canConfirm).toBe(true);

    await act(async () => result.current.confirm());
    expect(setsOf(db, workoutId)[0]).toMatchObject({ kind: 'work', completedAt: doneAt });
  });

  it('reports a failed correction as "corrigir série" and a failed first write as "concluir série"', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    // Only the first write fails: recording the error in the log goes through the database too.
    jest.spyOn(db, 'transaction').mockImplementationOnce(() => {
      throw new Error('disk full');
    });
    await act(async () => result.current.confirm());
    expect(listErrors(db)[0]).toMatchObject({ message: 'disk full', action: 'concluir série' });

    await act(async () => result.current.confirm());
    const [first] = setsOf(db, workoutId);
    await act(async () => result.current.pressItem(first?.id ?? ''));
    expect(result.current.mode).toBe('correct');
    await act(async () => result.current.setKind('work'));
    jest.spyOn(db, 'transaction').mockImplementationOnce(() => {
      throw new Error('locked');
    });

    await act(async () => result.current.confirm());

    expect(listErrors(db)[0]).toMatchObject({ message: 'locked', action: 'corrigir série' });
    expect(setsOf(db, workoutId)[0]?.kind).toBe('warmup');
    consoleError.mockRestore();
  });

  it('needs a load (0 is one) and at least 1 repetition to confirm', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db, {
      variations: [
        {
          exercises: [exerciseDraft(db, 'Voador', [{ kind: 'work', loadGrams: null, reps: null }])],
        },
      ],
    });
    const { result } = await renderLogSet(db, startTestWorkout(db, { routineId }));
    expect(result.current.canConfirm).toBe(false);

    await act(async () => result.current.setLoad(0));
    expect(result.current.canConfirm).toBe(false);
    await act(async () => result.current.setReps(1));
    expect(result.current.canConfirm).toBe(true);
  });

  it('goes back to the prefill when a set is chosen again, not to what was adjusted before', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    const [warmup, work1, work2] = setsOf(db, workoutId);

    await act(async () => result.current.pressItem(work1?.id ?? ''));
    await act(async () => result.current.setLoad(90_000));
    await act(async () => result.current.setReps(3));
    await act(async () => result.current.pressItem(work2?.id ?? ''));
    await act(async () => result.current.pressItem(work1?.id ?? ''));
    expect(result.current.loadGrams).toBe(80_000);
    expect(result.current.reps).toBe(10);

    // A tentative set too.
    await act(async () => result.current.pressItem('add'));
    await act(async () => result.current.setLoad(50_000));
    await act(async () => result.current.pressItem(work1?.id ?? ''));
    await act(async () => result.current.pressItem('add'));
    expect(result.current.mode).toBe('record');
    expect(result.current.loadGrams).toBeNull();

    // And the kind that was picked for the correction of a done set.
    await act(async () => result.current.pressItem(warmup?.id ?? ''));
    await act(async () => result.current.confirm());
    await act(async () => result.current.pressItem(warmup?.id ?? ''));
    await act(async () => result.current.setKind('work'));
    await act(async () => result.current.setLoad(30_000));
    expect(result.current.kind).toBe('work');
    await act(async () => result.current.pressItem(work1?.id ?? ''));
    await act(async () => result.current.pressItem(warmup?.id ?? ''));
    expect(result.current.kind).toBe('warmup');
    expect(result.current.loadGrams).toBe(20_000);
  });

  it('hides the comparison whenever the screen is in focus again', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startWorkout(db, { afterEarlier: true }));
    await act(async () => result.current.toggleLast());
    expect(result.current.showLast).toBe(true);
    expect(result.current.lastLabel).toBe('26/11');

    // Another exercise was opened on top of this screen, and then this one was shown again.
    await act(async () => mockFocusEffects.forEach((effect) => effect()));

    expect(result.current.showLast).toBe(false);
    expect(result.current.lastLabel).toBeUndefined();
  });

  it('keeps what was adjusted when the set that is already chosen is chosen again', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    const [, work1] = setsOf(db, workoutId);

    await act(async () => result.current.pressItem(work1?.id ?? ''));
    await act(async () => result.current.setLoad(90_000));
    await act(async () => result.current.setReps(3));

    // The plate of the set of the turn, and the kind that is already on.
    await act(async () => result.current.pressItem(work1?.id ?? ''));
    await act(async () => result.current.setKind('work'));

    expect(result.current.loadGrams).toBe(90_000);
    expect(result.current.reps).toBe(3);

    // The same on a tentative set: the kind that is already on changes nothing.
    await act(async () => result.current.pressItem('add'));
    await act(async () => result.current.setLoad(50_000));
    await act(async () => result.current.setKind('work'));
    expect(result.current.loadGrams).toBe(50_000);
  });

  it('leaves the correction when the set under correction is pressed again', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    await act(async () => result.current.confirm());
    const [warmup] = setsOf(db, workoutId);

    await act(async () => result.current.pressItem(warmup?.id ?? ''));
    expect(result.current.mode).toBe('correct');
    await act(async () => result.current.setLoad(90_000));
    expect(result.current.loadGrams).toBe(90_000);

    await act(async () => result.current.pressItem(warmup?.id ?? ''));

    // Back on the set of the turn, with what was adjusted dropped and nothing written.
    expect(result.current.mode).toBe('record');
    expect(result.current.kind).toBe('work');
    expect(result.current.loadGrams).not.toBe(90_000);
    expect(setsOf(db, workoutId)[0]).toMatchObject({ loadGrams: 20_000 });
  });

  it('goes back to the card of a done exercise when the set under correction is pressed again', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    for (let done = 0; done < 4; done += 1) await act(async () => result.current.confirm());
    expect(result.current.exerciseComplete).toBe(true);
    const [warmup] = setsOf(db, workoutId);

    await act(async () => result.current.pressItem(warmup?.id ?? ''));
    expect(result.current.exerciseComplete).toBe(false);
    expect(result.current.mode).toBe('correct');
    await act(async () => result.current.pressItem(warmup?.id ?? ''));

    expect(result.current.exerciseComplete).toBe(true);
  });

  it('keeps the adjustments when a pending set already chosen is pressed again', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    const [warmup] = setsOf(db, workoutId);
    await act(async () => result.current.setLoad(33_000));

    await act(async () => result.current.pressItem(warmup?.id ?? ''));

    expect(result.current.mode).toBe('record');
    expect(result.current.loadGrams).toBe(33_000);
  });
});

describe('useLogSet: the measure, the time and the stopwatch of the set on screen', () => {
  const NOW = new Date(2026, 11, 1, 18, 42).getTime();
  const plank: SetDraft = { kind: 'work', loadGrams: 5_000, reps: null, seconds: 45 };

  beforeEach(() => jest.useFakeTimers({ now: NOW }));
  afterEach(() => jest.useRealTimers());

  /** A seeded exercise turned into a timed one, as a routine exercise. */
  function timedExercise(db: Db, name: string, sets: SetDraft[]): RoutineExerciseDraft {
    const draft = exerciseDraft(db, name, sets);
    db.update(exercises).set({ measure: 'time' }).where(eq(exercises.id, draft.exerciseId)).run();
    return { ...draft, measure: 'time' };
  }

  /**
   * A workout whose first exercise is timed (two sets of 5 kg, 45 s planned) and whose second is
   * by repetitions (two sets). With `afterEarlier`, the first was done on 26/11 as 6 kg for 50 s
   * and 6 kg for 55 s.
   */
  function startTimedWorkout(db: Db, opts: { afterEarlier?: boolean } = {}): string {
    const routineId = saveTestRoutine(db, {
      variations: [
        {
          exercises: [
            timedExercise(db, 'Abdominal infra', [plank, plank]),
            exerciseDraft(db, 'Voador', [workSet, workSet]),
          ],
        },
      ],
    });
    if (opts.afterEarlier) {
      const startedAt = new Date(2026, 10, 26, 18).getTime();
      const earlier = startTestWorkout(db, { routineId, now: startedAt });
      setsOf(db, earlier).forEach((set, index) =>
        completeSet(
          db,
          set.id,
          { kind: set.kind, measure: 'time', loadGrams: 6_000, seconds: 50 + index * 5 },
          startedAt + (index + 1) * 60_000,
        ),
      );
      finishWorkout(db, earlier);
    }
    return startTestWorkout(db, { routineId });
  }

  /** A workout of one exercise by repetitions: a warm-up and a work set. */
  function startRepsWorkout(db: Db): string {
    return startTestWorkout(db, {
      routineId: saveTestRoutine(db, {
        variations: [{ exercises: [exerciseDraft(db, 'Voador', [warmupSet, workSet])] }],
      }),
    });
  }

  const doneCount = (db: Db, workoutId: string, position = 0) =>
    setsOf(db, workoutId, position).filter((set) => set.completedAt !== null).length;

  it('opens a set of a timed exercise without a time and with the load prefilled', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startTimedWorkout(db));

    expect(result.current.measure).toBe('time');
    expect(result.current.seconds).toBeNull();
    expect(result.current.loadGrams).toBe(5_000);
    expect(result.current.prefillSeconds).toBe(45);
    expect(result.current.stopwatch).toEqual({ running: false, elapsedSeconds: 0 });
    expect(result.current.mode).toBe('record');
    expect(result.current.canConfirm).toBe(false);
  });

  it('starts a timed set with no planned load and no last time at 0 kg, so a plank concludes without the load', async () => {
    const db = seededDb();
    const bodyweight: SetDraft = { kind: 'work', loadGrams: null, reps: null, seconds: 45 };
    const routineId = saveTestRoutine(db, {
      variations: [{ exercises: [timedExercise(db, 'Abdominal infra', [bodyweight])] }],
    });
    const workoutId = startTestWorkout(db, { routineId });
    const { result } = await renderLogSet(db, workoutId);

    expect(result.current.loadGrams).toBe(0);
    await act(async () => result.current.setSeconds(30));
    expect(result.current.canConfirm).toBe(true);
    await act(async () => result.current.confirm());
    expect(setsOf(db, workoutId)[0]).toMatchObject({ measure: 'time', loadGrams: 0, seconds: 30 });
  });

  it('keeps a repetitions set with no planned load without a load', async () => {
    const db = seededDb();
    const bare: SetDraft = { kind: 'work', loadGrams: null, reps: 10 };
    const routineId = saveTestRoutine(db, {
      variations: [{ exercises: [exerciseDraft(db, 'Voador', [bare])] }],
    });
    const { result } = await renderLogSet(db, startTestWorkout(db, { routineId }));

    expect(result.current.loadGrams).toBeNull();
    expect(result.current.canConfirm).toBe(false);
  });

  it('keeps the load a timed set is given by the plan or by the last time', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startTimedWorkout(db, { afterEarlier: true }));
    expect(result.current.loadGrams).toBe(6_000);
  });

  it('switches only the selected set to time and back to repetitions with its number', async () => {
    const db = seededDb();
    const workoutId = startRepsWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    const [, work] = setsOf(db, workoutId);
    expect(result.current.measure).toBe('reps');
    expect(result.current.reps).toBe(12);

    // Quadro 9: the card opens at the stopwatch and the head of its table changes at once.
    await act(async () => result.current.setMeasure('time'));
    expect(result.current.measure).toBe('time');
    expect(result.current.seconds).toBeNull();
    expect(result.current.stopwatch).toEqual({ running: false, elapsedSeconds: 0 });
    expect(result.current.canConfirm).toBe(false);
    expect(result.current.items.map((item) => item.measure)).toEqual(['time', 'reps', 'reps']);

    // Back to repetitions: the number that came filled in.
    await act(async () => result.current.setMeasure('reps'));
    expect(result.current.measure).toBe('reps');
    expect(result.current.reps).toBe(12);
    expect(result.current.items.map((item) => item.measure)).toEqual(['reps', 'reps', 'reps']);

    // The choice is for that set only: the next one is by repetitions again, and so is the
    // set when it comes back.
    await act(async () => result.current.setMeasure('time'));
    await act(async () => result.current.pressItem(work?.id ?? ''));
    expect(result.current.measure).toBe('reps');
    await act(async () => result.current.pressItem(setsOf(db, workoutId)[0]?.id ?? ''));
    expect(result.current.measure).toBe('reps');
  });

  it('drops the marked time when switching back to repetitions', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startRepsWorkout(db));

    await act(async () => result.current.setMeasure('time'));
    await act(async () => result.current.setSeconds(40));
    expect(result.current.seconds).toBe(40);
    expect(result.current.canConfirm).toBe(true);

    await act(async () => result.current.setMeasure('reps'));
    expect(result.current.seconds).toBeNull();
    await act(async () => result.current.setMeasure('time'));
    expect(result.current.seconds).toBeNull();
    expect(result.current.canConfirm).toBe(false);
  });

  it('counts the stopwatch by the clock, not by redraws', async () => {
    const db = seededDb();
    const { result, rerender } = await renderLogSet(db, startTimedWorkout(db));

    await act(async () => result.current.startStopwatch());
    expect(result.current.stopwatch).toEqual({ running: true, elapsedSeconds: 0 });

    // The phone was locked for 50 s: no redraw happened meanwhile, one is enough to be right.
    jest.setSystemTime(NOW + 50_000);
    await act(async () => jest.advanceTimersByTime(250));
    expect(result.current.stopwatch).toEqual({ running: true, elapsedSeconds: 50 });

    // Any draw is enough, with no timer firing: the number is the clock's, not a count of draws.
    jest.setSystemTime(NOW + 90_000);
    await rerender({ at: 0 });
    expect(result.current.stopwatch.elapsedSeconds).toBe(90);

    // It redraws by itself while it runs, four times a second.
    await act(async () => jest.advanceTimersByTime(1_000));
    expect(result.current.stopwatch.elapsedSeconds).toBe(91);
  });

  it('marks the stopped time, clamped to at least 1 second', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startTimedWorkout(db));

    await act(async () => result.current.startStopwatch());
    await act(async () => result.current.stopStopwatch());
    expect(result.current.seconds).toBe(1);
    expect(result.current.stopwatch).toEqual({ running: false, elapsedSeconds: 0 });
    expect(result.current.canConfirm).toBe(true);

    await act(async () => result.current.setMeasure('reps'));
    await act(async () => result.current.setMeasure('time'));
    await act(async () => result.current.startStopwatch());
    jest.setSystemTime(NOW + 50_900);
    await act(async () => result.current.stopStopwatch());
    expect(result.current.seconds).toBe(50);

    // And at most 99 min 59 s.
    await act(async () => result.current.setMeasure('reps'));
    await act(async () => result.current.setMeasure('time'));
    await act(async () => result.current.startStopwatch());
    jest.setSystemTime(NOW + 50_900 + 7_000_000);
    await act(async () => result.current.stopStopwatch());
    expect(result.current.seconds).toBe(5_999);
  });

  describe('drops the stopwatch, writing nothing', () => {
    it('on another set', async () => {
      const db = seededDb();
      const workoutId = startTimedWorkout(db);
      const { result } = await renderLogSet(db, workoutId);

      await act(async () => result.current.startStopwatch());
      await act(async () => result.current.pressItem(setsOf(db, workoutId)[1]?.id ?? ''));

      expect(result.current.stopwatch).toEqual({ running: false, elapsedSeconds: 0 });
      expect(doneCount(db, workoutId)).toBe(0);
    });

    it('on another exercise', async () => {
      const db = seededDb();
      const workoutId = startTimedWorkout(db);
      const { result, rerender } = await renderLogSet(db, workoutId);

      await act(async () => result.current.startStopwatch());
      await rerender({ at: 1 });
      await rerender({ at: 0 });

      expect(result.current.stopwatch.running).toBe(false);
      expect(doneCount(db, workoutId)).toBe(0);
    });

    it('when the screen loses focus, and it stays dropped when the focus comes back', async () => {
      const db = seededDb();
      const workoutId = startTimedWorkout(db);
      const { result } = await renderLogSet(db, workoutId);

      await act(async () => result.current.startStopwatch());
      await act(async () => mockBlurCleanups.forEach((cleanup) => cleanup()));
      expect(result.current.stopwatch).toEqual({ running: false, elapsedSeconds: 0 });
      await act(async () => mockFocusEffects.forEach((effect) => effect()));

      expect(result.current.stopwatch.running).toBe(false);
      expect(result.current.seconds).toBeNull();
      expect(doneCount(db, workoutId)).toBe(0);
    });

    it('when the workout is paused', async () => {
      const db = seededDb();
      const workoutId = startTimedWorkout(db);
      const { result } = await renderLogSet(db, workoutId);

      await act(async () => result.current.startStopwatch());
      pauseWorkout(db, workoutId);
      await act(async () => notifyWorkoutsChanged());

      expect(result.current.workout?.pausedAt).not.toBeNull();
      expect(result.current.stopwatch).toEqual({ running: false, elapsedSeconds: 0 });
      expect(doneCount(db, workoutId)).toBe(0);
    });

    it('when the workout is ended from somewhere else', async () => {
      const db = seededDb();
      const workoutId = startTimedWorkout(db);
      const { result } = await renderLogSet(db, workoutId);
      const [first] = setsOf(db, workoutId);
      completeSet(db, first?.id ?? '', {
        kind: 'work',
        measure: 'time',
        loadGrams: 0,
        seconds: 30,
      });
      await act(async () => notifyWorkoutsChanged());

      await act(async () => result.current.startStopwatch());
      expect(result.current.stopwatch.running).toBe(true);
      finishWorkout(db, workoutId);
      await act(async () => notifyWorkoutsChanged());

      expect(result.current.workout?.status).not.toBe('in_progress');
      expect(result.current.stopwatch).toEqual({ running: false, elapsedSeconds: 0 });
      expect(doneCount(db, workoutId)).toBe(1);
    });

    it('keeps a stopwatch started while correcting a workout that was already ended', async () => {
      const db = seededDb();
      const workoutId = startRepsWorkout(db);
      const [first] = setsOf(db, workoutId);
      completeSet(db, first?.id ?? '', { kind: 'warmup', loadGrams: 20_000, reps: 12 });
      finishWorkout(db, workoutId);
      const { result } = await renderLogSet(db, workoutId);
      await act(async () => result.current.pressItem(first?.id ?? ''));

      await act(async () => result.current.setMeasure('time'));
      await act(async () => result.current.startStopwatch());

      expect(result.current.stopwatch.running).toBe(true);
    });

    it('keeps the time already marked when the screen loses focus: only the count is cancelled', async () => {
      const db = seededDb();
      const { result } = await renderLogSet(db, startTimedWorkout(db));

      await act(async () => result.current.setSeconds(40));
      await act(async () => mockBlurCleanups.forEach((cleanup) => cleanup()));

      expect(result.current.seconds).toBe(40);
    });
  });

  it('gives the step of a timed set: start, running, then the fields once the time is marked', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startTimedWorkout(db));

    expect(result.current.timedStep).toBe('start');
    await act(async () => result.current.startStopwatch());
    expect(result.current.timedStep).toBe('running');
    jest.setSystemTime(NOW + 12_000);
    await act(async () => result.current.stopStopwatch());
    expect(result.current.timedStep).toBe('fields');

    // Another set drops the time: back to the start. A time typed marks it too.
    await act(async () => result.current.pressItem('add'));
    expect(result.current.timedStep).toBe('start');
    await act(async () => result.current.setSeconds(30));
    expect(result.current.timedStep).toBe('fields');
  });

  it('gives the fields for a set by repetitions, and the start for one switched to time', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startRepsWorkout(db));

    expect(result.current.timedStep).toBe('fields');
    await act(async () => result.current.setMeasure('time'));
    expect(result.current.timedStep).toBe('start');
    await act(async () => result.current.setMeasure('reps'));
    expect(result.current.timedStep).toBe('fields');
  });

  it('gives the start for a done set switched to time while corrected', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startRepsWorkout(db));
    await act(async () => result.current.confirm());
    await act(async () =>
      result.current.pressItem(setsOf(db, result.current.workout?.id ?? '')[0]?.id ?? ''),
    );
    expect(result.current.mode).toBe('correct');
    expect(result.current.timedStep).toBe('fields');

    await act(async () => result.current.setMeasure('time'));

    expect(result.current.timedStep).toBe('start');
  });

  it('writes nothing while the stopwatch runs', async () => {
    const db = seededDb();
    const workoutId = startTimedWorkout(db);
    const { result } = await renderLogSet(db, workoutId);

    await act(async () => result.current.startStopwatch());
    expect(result.current.canConfirm).toBe(false);
    await act(async () => result.current.setSeconds(45));
    expect(result.current.canConfirm).toBe(false);
    await act(async () => result.current.confirm());

    expect(doneCount(db, workoutId)).toBe(0);
    expect(result.current.stopwatch.running).toBe(true);
  });

  it('saves a timed set with the seconds marked, refusing 0 and 6000', async () => {
    const db = seededDb();
    const workoutId = startTimedWorkout(db);
    const { result } = await renderLogSet(db, workoutId);

    await act(async () => result.current.setSeconds(0));
    expect(result.current.canConfirm).toBe(false);
    await act(async () => result.current.setSeconds(6_000));
    expect(result.current.canConfirm).toBe(false);
    await act(async () => result.current.setSeconds(45));
    expect(result.current.canConfirm).toBe(true);
    await act(async () => result.current.confirm());

    expect(setsOf(db, workoutId)[0]).toMatchObject({
      measure: 'time',
      seconds: 45,
      reps: null,
      loadGrams: 5_000,
    });
    // The next set opens by time again, at the start.
    expect(result.current.ordinal).toBe(2);
    expect(result.current.measure).toBe('time');
    expect(result.current.seconds).toBeNull();
  });

  it('saves the time marked by the stopwatch with the load adjusted on the card', async () => {
    const db = seededDb();
    const workoutId = startTimedWorkout(db);
    const { result } = await renderLogSet(db, workoutId);

    await act(async () => result.current.startStopwatch());
    jest.setSystemTime(NOW + 32_000);
    await act(async () => result.current.stopStopwatch());
    await act(async () => result.current.setLoad(7_500));
    await act(async () => result.current.confirm());

    expect(setsOf(db, workoutId)[0]).toMatchObject({
      measure: 'time',
      seconds: 32,
      loadGrams: 7_500,
    });
  });

  it('saves a set switched to time on a repetitions exercise, and the others stay by repetitions', async () => {
    const db = seededDb();
    const workoutId = startRepsWorkout(db);
    const { result } = await renderLogSet(db, workoutId);

    await act(async () => result.current.setMeasure('time'));
    await act(async () => result.current.setSeconds(30));
    await act(async () => result.current.confirm());

    const [first, second] = setsOf(db, workoutId);
    expect(first).toMatchObject({ measure: 'time', seconds: 30, reps: null, loadGrams: 20_000 });
    expect(second).toMatchObject({ measure: 'reps', seconds: null });
    expect(result.current.measure).toBe('reps');
  });

  it('records one set for two quick taps on "Concluir série" by time', async () => {
    const db = seededDb();
    const workoutId = startTimedWorkout(db);
    const { result } = await renderLogSet(db, workoutId);

    await act(async () => result.current.setSeconds(45));
    await act(async () => {
      result.current.confirm();
      result.current.confirm();
    });

    expect(doneCount(db, workoutId)).toBe(1);
    expect(setsOf(db, workoutId)[0]).toMatchObject({ measure: 'time', seconds: 45 });
  });

  it('opens a done timed set with its stored time and load, ready to correct', async () => {
    const db = seededDb();
    const workoutId = startTimedWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    await act(async () => result.current.setSeconds(30));
    await act(async () => result.current.confirm());
    const [first] = setsOf(db, workoutId);

    await act(async () => result.current.pressItem(first?.id ?? ''));
    expect(result.current.mode).toBe('correct');
    expect(result.current.measure).toBe('time');
    expect(result.current.seconds).toBe(30);
    expect(result.current.loadGrams).toBe(5_000);
    expect(result.current.canConfirm).toBe(false);

    await act(async () => result.current.setSeconds(35));
    expect(result.current.canConfirm).toBe(true);
    await act(async () => result.current.setSeconds(30));
    expect(result.current.canConfirm).toBe(false);

    await act(async () => result.current.setSeconds(35));
    await act(async () => result.current.confirm());
    expect(setsOf(db, workoutId)[0]).toMatchObject({ measure: 'time', seconds: 35 });
  });

  it('corrects a done timed set to repetitions, which counts as a change of its own', async () => {
    const db = seededDb();
    const workoutId = startTimedWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    await act(async () => result.current.setSeconds(30));
    await act(async () => result.current.confirm());
    await act(async () => result.current.pressItem(setsOf(db, workoutId)[0]?.id ?? ''));

    await act(async () => result.current.setMeasure('reps'));
    expect(result.current.measure).toBe('reps');
    expect(result.current.seconds).toBeNull();
    await act(async () => result.current.setReps(12));
    expect(result.current.canConfirm).toBe(true);
    await act(async () => result.current.confirm());

    expect(setsOf(db, workoutId)[0]).toMatchObject({
      measure: 'reps',
      reps: 12,
      seconds: null,
      loadGrams: 5_000,
    });
  });

  it('offers the seconds of the last time, else the planned ones, to type', async () => {
    const db = seededDb();
    const withLast = startTimedWorkout(db, { afterEarlier: true });
    const { result } = await renderLogSet(db, withLast);

    expect(result.current.prefillSeconds).toBe(50);
    expect(result.current.seconds).toBeNull();
    await act(async () => result.current.setSeconds(48));
    await act(async () => result.current.confirm());
    expect(result.current.prefillSeconds).toBe(55);

    const other = seededDb();
    const { result: fresh } = await renderLogSet(other, startTimedWorkout(other));
    expect(fresh.current.prefillSeconds).toBe(45);
  });

  it('heads the selected set with the measure chosen on screen', async () => {
    const db = seededDb();
    const workoutId = startTimedWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    expect(result.current.items.map((item) => item.measure)).toEqual(['time', 'time', 'time']);

    await act(async () => result.current.setMeasure('reps'));
    expect(result.current.items.map((item) => item.measure)).toEqual(['reps', 'time', 'time']);

    // The tentative set takes the measure chosen for it too.
    await act(async () => result.current.pressItem('add'));
    expect(result.current.items.map((item) => item.measure)).toEqual(['time', 'time', 'time']);
    await act(async () => result.current.setMeasure('reps'));
    expect(result.current.items.map((item) => item.measure)).toEqual(['time', 'time', 'reps']);
    expect(result.current.items.at(-1)?.state).not.toBe('add');
  });

  it('gives each plate the measure and the seconds of its own set', async () => {
    const db = seededDb();
    const workoutId = startTimedWorkout(db, { afterEarlier: true });
    const { result } = await renderLogSet(db, workoutId);
    const [first, second] = setsOf(db, workoutId);

    // A timed exercise with one set done by time, one done by repetitions and one to do.
    await act(async () => result.current.setSeconds(48));
    await act(async () => result.current.confirm());
    await act(async () => result.current.setMeasure('reps'));
    await act(async () => result.current.setReps(9));
    await act(async () => result.current.confirm());
    expect(first?.id).toBeDefined();
    expect(second?.id).toBeDefined();
    const items = result.current.items;

    // Done sets keep what they were stored with, and so does the "last time" of each.
    expect(items[0]).toMatchObject({
      measure: 'time',
      today: { loadGrams: 6_000, reps: null, seconds: 48 },
      last: { measure: 'time', loadGrams: 6_000, reps: null, seconds: 50 },
    });
    expect(items[1]).toMatchObject({
      measure: 'reps',
      today: { loadGrams: 6_000, reps: 9, seconds: null },
      last: { measure: 'time', loadGrams: 6_000, reps: null, seconds: 55 },
    });
    // Both are done, so there is no set of the turn: the dashed plate follows, with the exercise's
    // own measure.
    expect(items.map((item) => item.state)).toEqual(['done', 'done', 'add']);
    expect(items.some((item) => item.current)).toBe(false);
    expect(items[2]?.measure).toBe('time');
  });

  it('gives the dashed plate the measure of the exercise, not the one chosen for the set on screen', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startTimedWorkout(db));

    await act(async () => result.current.setMeasure('reps'));
    expect(result.current.items.at(-1)).toMatchObject({ state: 'add', measure: 'time' });
  });

  it('compares the marked time with the last timed set: an up diff of "5 s"', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startTimedWorkout(db, { afterEarlier: true }));

    // The load comes from the last time (6 kg). Before a time is marked only it is compared.
    expect(result.current.loadGrams).toBe(6_000);
    expect(result.current.lastTime.lastText).toBe('última vez 6 kg × 0:50');
    expect(result.current.lastTime.diffs).toEqual([]);
    await act(async () => result.current.setLoad(7_000));
    expect(result.current.lastTime.diffs.map((diff) => diff.field)).toEqual(['load']);

    await act(async () => result.current.setLoad(6_000));
    await act(async () => result.current.setSeconds(55));
    expect(result.current.lastTime.diffs).toEqual([
      { field: 'seconds', direction: 'up', text: '0:05', spoken: '5 segundos a mais' },
    ]);
    await act(async () => result.current.setSeconds(45));
    expect(result.current.lastTime.diffs).toEqual([
      { field: 'seconds', direction: 'down', text: '0:05', spoken: '5 segundos a menos' },
    ]);
  });

  it('compares a set switched to repetitions with a last time by time on the load only', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startTimedWorkout(db, { afterEarlier: true }));

    await act(async () => result.current.setMeasure('reps'));
    await act(async () => result.current.setReps(10));
    await act(async () => result.current.setLoad(7_000));
    expect(result.current.lastTime.diffs.map((diff) => diff.field)).toEqual(['load']);
  });
});

describe('useLogSet: the load type of the set card', () => {
  const REMADA = 'Remada curvada com barra';

  const perSide = (db: Db) => setExerciseLoadType(db, exerciseId(db, REMADA), 'per_side');
  const storedType = (db: Db) => getExercise(db, exerciseId(db, REMADA))?.loadType;

  /** Every set of the first exercise is a work set planned at 80 kg, so the first set to do has a load to convert. */
  function startWorkSets(db: Db, opts: { afterEarlier?: boolean } = {}): string {
    const routineId = saveTestRoutine(db, {
      variations: [{ exercises: [exerciseDraft(db, REMADA, [workSet, workSet, workSet])] }],
    });
    if (opts.afterEarlier) finishEarlierWorkSets(db, routineId);
    return startTestWorkout(db, { routineId });
  }

  function finishEarlierWorkSets(db: Db, routineId: string): void {
    const startedAt = new Date(2026, 10, 26, 18).getTime();
    const id = startTestWorkout(db, { routineId, now: startedAt });
    setsOf(db, id).forEach((set, index) => {
      completeSet(
        db,
        set.id,
        { kind: set.kind, loadGrams: 40_000, reps: 10 },
        startedAt + (index + 1) * 60_000,
      );
    });
    finishWorkout(db, id);
  }

  it('gives the card the type of the exercise for a set to do, and the stored one for a done set', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    expect(result.current.loadType).toBe('total');

    // The first set is done as total; then the exercise goes to each side.
    await act(async () => result.current.confirm());
    perSide(db);
    await act(async () => notifyWorkoutsChanged());
    expect(result.current.loadType).toBe('per_side'); // the next set to do

    const [first] = setsOf(db, workoutId);
    await act(async () => result.current.pressItem(first?.id ?? ''));
    expect(result.current.mode).toBe('correct');
    expect(result.current.loadType).toBe('total'); // as it was recorded
  });

  it('fills a set to do of a per-side exercise with half of the total recorded last time, and compares in that type', async () => {
    const db = seededDb();
    const workoutId = startWorkSets(db, { afterEarlier: true });
    perSide(db);
    const { result } = await renderLogSet(db, workoutId);

    expect(result.current.loadType).toBe('per_side');
    expect(result.current.loadGrams).toBe(20_000);
    expect(result.current.lastTime.lastText).toBe('última vez 20 kg × 10');
    expect(result.current.lastTime.diffs.map((diff) => diff.field)).toEqual([]);
    await act(async () => result.current.setLoad(22_500));
    expect(result.current.lastTime.diffs).toEqual([
      { field: 'load', direction: 'up', text: '2,5 kg', spoken: '2,5 kg a mais' },
    ]);
  });

  it('switches a set to do to the other type, keeping the number and storing the type in the exercise', async () => {
    const db = seededDb();
    const workoutId = startWorkSets(db);
    perSide(db);
    const { result } = await renderLogSet(db, workoutId);
    await act(async () => result.current.setLoad(20_000));
    expect(result.current.loadType).toBe('per_side');

    await act(async () => result.current.setLoadType('total'));
    expect(result.current.loadGrams).toBe(20_000);
    expect(result.current.loadType).toBe('total');
    expect(storedType(db)).toBe('total');
    expect(result.current.exercise?.defaultLoadType).toBe('total');

    await act(async () => result.current.setLoadType('per_side'));
    expect(result.current.loadGrams).toBe(20_000);
    expect(result.current.loadType).toBe('per_side');
    expect(storedType(db)).toBe('per_side');

    // The same type changes nothing.
    await act(async () => result.current.setLoadType('per_side'));
    expect(result.current.loadGrams).toBe(20_000);
  });

  describe('the number stays when the type is switched', () => {
    async function onFirstSet(
      load: number | null,
      opts: { afterEarlier?: boolean; perSide?: boolean } = {},
    ) {
      const db = seededDb();
      const workoutId = startWorkSets(db, opts);
      if (opts.perSide) perSide(db);
      const hook = await renderLogSet(db, workoutId);
      if (load !== null) await act(async () => hook.result.current.setLoad(load));
      return { db, workoutId, result: hook.result };
    }

    it('keeps a total number when going to each side, with no halving and no rounding', async () => {
      const { result } = await onFirstSet(40_000);

      await act(async () => result.current.setLoadType('per_side'));

      expect(result.current.loadType).toBe('per_side');
      expect(result.current.loadGrams).toBe(40_000);
    });

    it('keeps a per-side number when going to the total, with no doubling', async () => {
      const { result } = await onFirstSet(20_000, { perSide: true });

      await act(async () => result.current.setLoadType('total'));

      expect(result.current.loadType).toBe('total');
      expect(result.current.loadGrams).toBe(20_000);
    });

    it('keeps an odd number that a halving would round', async () => {
      const { result } = await onFirstSet(17_500);

      await act(async () => result.current.setLoadType('per_side'));
      expect(result.current.loadGrams).toBe(17_500);
      await act(async () => result.current.setLoadType('total'));

      expect(result.current.loadGrams).toBe(17_500);
    });

    it('keeps the number that came filled in from the plan, in both directions', async () => {
      const { result } = await onFirstSet(null);
      expect(result.current.loadGrams).toBe(80_000);

      await act(async () => result.current.setLoadType('per_side'));
      expect(result.current.loadGrams).toBe(80_000);
      await act(async () => result.current.setLoadType('total'));
      expect(result.current.loadGrams).toBe(80_000);
    });

    it('keeps the number that came filled in from the last workout, which was written as a total', async () => {
      const { result } = await onFirstSet(null, { afterEarlier: true });
      expect(result.current.loadGrams).toBe(40_000);

      await act(async () => result.current.setLoadType('per_side'));

      expect(result.current.loadGrams).toBe(40_000);
    });

    it('keeps a number stepped on the card', async () => {
      const { result } = await onFirstSet(40_000);
      await act(async () => result.current.setLoad(42_500));

      await act(async () => result.current.setLoadType('per_side'));

      expect(result.current.loadGrams).toBe(42_500);
    });

    it('keeps a number as high as 600 kg', async () => {
      const { result } = await onFirstSet(600_000);

      await act(async () => result.current.setLoadType('per_side'));

      expect(result.current.loadGrams).toBe(600_000);
    });

    it('records the set with the new type and the number on the card', async () => {
      const { db, workoutId, result } = await onFirstSet(40_000);
      await act(async () => result.current.setLoadType('per_side'));

      await act(async () => result.current.confirm());

      expect(setsOf(db, workoutId)[0]).toMatchObject({ loadType: 'per_side', loadGrams: 40_000 });
    });

    it('still writes "última vez" in the new type, converted from what was recorded', async () => {
      const { result } = await onFirstSet(null, { afterEarlier: true }); // last time: 40 kg total x 10
      expect(result.current.lastTime.lastText).toBe('última vez 40 kg × 10');

      await act(async () => result.current.setLoadType('per_side'));

      // The card keeps 40 (each side); the line is the last 40 total written per side.
      expect(result.current.loadGrams).toBe(40_000);
      expect(result.current.lastTime.lastText).toBe('última vez 20 kg × 10');
      expect(result.current.lastTime.diffs.map((diff) => diff.field)).toEqual(['load']);
    });

    it('fills the next set from the history in the new type, as it always did', async () => {
      const { db, workoutId, result } = await onFirstSet(null, { afterEarlier: true });
      await act(async () => result.current.setLoadType('per_side'));
      expect(result.current.loadGrams).toBe(40_000);

      const [, second] = setsOf(db, workoutId);
      await act(async () => result.current.pressItem(second?.id ?? ''));

      // Last time 40 kg total is 20 kg each side.
      expect(result.current.loadGrams).toBe(20_000);
    });

    it('does not carry the pinned number past the end of the set', async () => {
      const { result } = await onFirstSet(40_000);
      await act(async () => result.current.setLoadType('per_side'));
      expect(result.current.loadGrams).toBe(40_000);

      // The set is concluded; the next one is another selection and gets its own number.
      await act(async () => result.current.confirm());

      expect(result.current.loadGrams).toBe(80_000);
    });

    it('still stores the type of the exercise on every switch', async () => {
      const { db, result } = await onFirstSet(17_500);

      await act(async () => result.current.setLoadType('per_side'));
      expect(storedType(db)).toBe('per_side');
      await act(async () => result.current.setLoadType('total'));
      expect(storedType(db)).toBe('total');
    });
  });

  it('leaves an empty load empty when the type is switched', async () => {
    const db = seededDb();
    const bare: SetDraft = { kind: 'work', loadGrams: null, reps: 10 };
    const routineId = saveTestRoutine(db, {
      variations: [{ exercises: [exerciseDraft(db, 'Voador', [bare])] }],
    });
    const { result } = await renderLogSet(db, startTestWorkout(db, { routineId }));
    expect(result.current.loadGrams).toBeNull();

    await act(async () => result.current.setLoadType('per_side'));

    expect(result.current.loadType).toBe('per_side');
    expect(result.current.loadGrams).toBeNull();
  });

  it('records a set with the type of the card', async () => {
    const db = seededDb();
    const workoutId = startWorkSets(db);
    perSide(db);
    const { result } = await renderLogSet(db, workoutId);

    await act(async () => result.current.confirm());

    expect(setsOf(db, workoutId)[0]).toMatchObject({ loadType: 'per_side', loadGrams: 80_000 });
  });

  it('keeps the done sets of the workout as recorded when the exercise switches type', async () => {
    const db = seededDb();
    const workoutId = startWorkSets(db);
    const { result } = await renderLogSet(db, workoutId);
    await act(async () => result.current.confirm());
    expect(setsOf(db, workoutId)[0]).toMatchObject({ loadType: 'total', loadGrams: 80_000 });

    await act(async () => result.current.setLoadType('per_side'));

    expect(setsOf(db, workoutId)[0]).toMatchObject({ loadType: 'total', loadGrams: 80_000 });
    expect(result.current.exercise?.defaultLoadType).toBe('per_side');
  });

  it('switches a done set under correction without converting its number nor touching the exercise', async () => {
    const db = seededDb();
    const workoutId = startWorkSets(db);
    const { result } = await renderLogSet(db, workoutId);
    await act(async () => result.current.confirm());
    const [first] = setsOf(db, workoutId);
    await act(async () => result.current.pressItem(first?.id ?? ''));
    expect(result.current.mode).toBe('correct');
    expect(result.current.canConfirm).toBe(false);

    await act(async () => result.current.setLoadType('per_side'));
    expect(result.current.loadType).toBe('per_side');
    expect(result.current.loadGrams).toBe(80_000);
    expect(result.current.canConfirm).toBe(true);

    // Back to the stored type: nothing left to save.
    await act(async () => result.current.setLoadType('total'));
    expect(result.current.canConfirm).toBe(false);

    await act(async () => result.current.setLoadType('per_side'));
    await act(async () => result.current.confirm());
    expect(setsOf(db, workoutId)[0]).toMatchObject({ loadType: 'per_side', loadGrams: 80_000 });
    expect(storedType(db)).toBe('total');
  });

  it('writes "última vez" in the type chosen on the card of a done total set under correction in a per-side exercise', async () => {
    const db = seededDb();
    const workoutId = startWorkSets(db, { afterEarlier: true }); // last time: 40 kg total x 10
    const { result } = await renderLogSet(db, workoutId);
    await act(async () => result.current.setLoad(40_000));
    await act(async () => result.current.confirm());
    perSide(db); // the exercise is per side now; the set stays recorded as total
    await act(async () => notifyWorkoutsChanged());
    const [first] = setsOf(db, workoutId);
    await act(async () => result.current.pressItem(first?.id ?? ''));
    expect(result.current.mode).toBe('correct');
    expect(result.current.exercise?.defaultLoadType).toBe('per_side');

    // The card is in the type the set was recorded in, so the phrase is a total.
    expect(result.current.loadType).toBe('total');
    expect(result.current.lastTime.lastText).toBe('última vez 40 kg × 10');

    // Switched on the card, the phrase goes to each side, whatever the exercise says.
    await act(async () => result.current.setLoadType('per_side'));
    expect(result.current.lastTime.lastText).toBe('última vez 20 kg × 10');

    await act(async () => result.current.setLoadType('total'));
    expect(result.current.lastTime.lastText).toBe('última vez 40 kg × 10');
  });

  it('changes nothing when the switch of a set to do cannot be saved', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const db = seededDb();
    const workoutId = startWorkSets(db);
    perSide(db);
    const { result } = await renderLogSet(db, workoutId);
    const failing = jest
      .spyOn(exercisesRepository, 'setExerciseLoadType')
      .mockImplementation(() => {
        throw new Error('disk');
      });

    try {
      await act(async () => result.current.setLoadType('total'));
    } finally {
      failing.mockRestore();
    }

    expect(result.current.loadType).toBe('per_side');
    expect(result.current.loadGrams).toBe(80_000);
    expect(storedType(db)).toBe('per_side');
    expect(listErrors(db)[0]).toMatchObject({
      message: 'disk',
      screen: 'Registrar série',
      action: 'trocar o tipo de carga',
    });
    consoleError.mockRestore();
  });

  it('hands the table the loads as recorded, each with its type, plain or compared', async () => {
    const db = seededDb();
    const workoutId = startWorkSets(db, { afterEarlier: true });
    const { result } = await renderLogSet(db, workoutId);
    await act(async () => result.current.setLoad(40_000));
    await act(async () => result.current.confirm());
    perSide(db);
    await act(async () => notifyWorkoutsChanged());

    // The set was done as a total; the exercise is per side now. Nothing is converted for the
    // table: PlateBar turns each load into the total by its type.
    const expectRecorded = () => {
      expect(result.current.items[0]?.today).toMatchObject({
        loadType: 'total',
        loadGrams: 40_000,
      });
      expect(result.current.items[0]?.last).toMatchObject({ loadType: 'total' });
      expect(result.current.items.at(-1)?.last).toBeUndefined();
    };
    expectRecorded();
    await act(async () => result.current.toggleLast());
    expectRecorded();
  });

  it('reads the planned load of a set to do as it is, in the type of the card', async () => {
    const db = seededDb();
    const workoutId = startWorkSets(db);
    perSide(db); // after the workout started: the rows say 'total', the card says per side
    const { result } = await renderLogSet(db, workoutId);

    expect(result.current.loadType).toBe('per_side');
    expect(result.current.loadGrams).toBe(80_000); // the planned number, not half of it

    await act(async () => result.current.setLoadType('total'));
    expect(result.current.loadGrams).toBe(80_000); // the same number, now a total

    const [, second] = setsOf(db, workoutId);
    await act(async () => result.current.pressItem(second?.id ?? ''));
    expect(result.current.loadGrams).toBe(80_000); // the next set: its planned number, now a total
    expect(setsOf(db, workoutId).map((set) => [set.plannedLoadGrams, set.loadType])).toEqual([
      [80_000, 'total'],
      [80_000, 'total'],
      [80_000, 'total'],
    ]);
  });
});

describe('useLogSet: the last time at the place of the workout', () => {
  const REMADA = 'Remada curvada com barra';
  const day = (dayOfMonth: number) => new Date(2026, 10, dayOfMonth, 18);

  /** The routine, the two places and the earlier workouts; the current one is started by each test. */
  function setup(db: Db) {
    return {
      routineId: saveRemadaRoutine(db),
      smartFit: createPlace(db, 'Smart Fit Centro').id,
      bluefit: createPlace(db, 'Bluefit Savassi').id,
    };
  }

  /** Records the warm-up, so the card is on the first work set, the one the earlier workouts did at `workLoad`. */
  async function toFirstWorkSet(result: { current: ReturnType<typeof useLogSet> }) {
    await act(async () => result.current.confirm());
    expect(result.current.kind).toBe('work');
  }

  it('fills and compares from the last time at the place of the workout', async () => {
    const db = seededDb();
    const { routineId, smartFit } = setup(db);
    finishEarlierWorkout(db, routineId, { day: day(26), workLoad: 70_000, placeId: smartFit });
    finishEarlierWorkout(db, routineId, { day: day(27), workLoad: 50_000 });
    const workoutId = startTestWorkout(db, { routineId, placeId: smartFit });
    const { result } = await renderLogSet(db, workoutId);
    await toFirstWorkSet(result);

    expect(result.current.loadGrams).toBe(70_000);
    expect(result.current.lastTime.lastText).toBe('última vez 70 kg × 8');
    expect(result.current.canToggleLast).toBe(true);
    await act(async () => result.current.setLoad(72_500));
    expect(result.current.lastTime.diffs).toEqual([
      { field: 'load', direction: 'up', text: '2,5 kg', spoken: '2,5 kg a mais' },
    ]);
    expect(result.current.lastTime.spoken).toContain('; hoje 2,5 kg a mais');
  });

  it('fills and compares from the workouts without place in a workout without place', async () => {
    const db = seededDb();
    const { routineId, smartFit } = setup(db);
    finishEarlierWorkout(db, routineId, { day: day(26), workLoad: 70_000, placeId: smartFit });
    finishEarlierWorkout(db, routineId, { day: day(27), workLoad: 50_000 });
    const { result } = await renderLogSet(db, startTestWorkout(db, { routineId }));
    await toFirstWorkSet(result);

    expect(result.current.loadGrams).toBe(50_000);
    expect(result.current.lastTime.lastText).toBe('última vez 50 kg × 8');
    await act(async () => result.current.setLoad(52_500));
    expect(result.current.lastTime.diffs.map((diff) => diff.field)).toEqual(['load']);
  });

  it('starts the first workout at a place from the last time elsewhere, with no arrow', async () => {
    const db = seededDb();
    const { routineId, smartFit, bluefit } = setup(db);
    finishEarlierWorkout(db, routineId, { day: day(26), workLoad: 70_000, placeId: bluefit });
    const { result } = await renderLogSet(
      db,
      startTestWorkout(db, { routineId, placeId: smartFit }),
    );
    expect(result.current.loadGrams).toBe(25_000); // the warm-up, from the reference elsewhere
    await toFirstWorkSet(result);

    expect(result.current.loadGrams).toBe(70_000);
    expect(result.current.lastTime.lastText).toBe('última vez 70 kg × 8');
    await act(async () => result.current.setLoad(72_500));
    expect(result.current.lastTime.diffs).toEqual([]);
    expect(result.current.lastTime.spoken).toBe('última vez 70 kg, 8 repetições');
    expect(result.current.canToggleLast).toBe(false);
    expect(result.current.lastLabel).toBeUndefined();
  });

  it("fills the first set at a place from the place's own list, before the last time elsewhere", async () => {
    const db = seededDb();
    const { routineId, smartFit, bluefit } = setup(db);
    finishEarlierWorkout(db, routineId, { day: day(26), workLoad: 70_000, placeId: smartFit });
    const plan50 = { ...workSet, loadGrams: 50_000 };
    savePlaceVariation(db, {
      routineId,
      placeId: bluefit,
      variationIndex: 0,
      exercises: [exerciseDraft(db, REMADA, [warmupSet, plan50, plan50, plan50])],
    });
    const { result } = await renderLogSet(
      db,
      startTestWorkout(db, { routineId, placeId: bluefit }),
    );
    await toFirstWorkSet(result);

    expect(result.current.loadGrams).toBe(50_000);
    expect(result.current.lastTime.lastText).toBe('última vez 70 kg × 8');
    expect(result.current.lastTime.lastText).not.toMatch(/Smart|aqui/);
    expect(result.current.lastTime.diffs).toEqual([]);
  });

  it('fills from the last time elsewhere when the place follows the routine', async () => {
    const db = seededDb();
    const { routineId, smartFit, bluefit } = setup(db);
    finishEarlierWorkout(db, routineId, { day: day(26), workLoad: 70_000, placeId: smartFit });
    const { result } = await renderLogSet(
      db,
      startTestWorkout(db, { routineId, placeId: bluefit }),
    );
    await toFirstWorkSet(result);

    expect(result.current.loadGrams).toBe(70_000);
    expect(result.current.lastTime.lastText).toBe('última vez 70 kg × 8');
    expect(result.current.lastTime.diffs).toEqual([]);
  });

  it('starts from a reference elsewhere without place, written "última vez"', async () => {
    const db = seededDb();
    const { routineId, smartFit } = setup(db);
    finishEarlierWorkout(db, routineId, { day: day(26), workLoad: 70_000 });
    const { result } = await renderLogSet(
      db,
      startTestWorkout(db, { routineId, placeId: smartFit }),
    );
    await toFirstWorkSet(result);

    expect(result.current.lastTime.lastText).toBe('última vez 70 kg × 8');
    await act(async () => result.current.setLoad(72_500));
    expect(result.current.lastTime.diffs).toEqual([]);
    expect(result.current.canToggleLast).toBe(false);
  });

  it('keeps the arrows when the last time is here, even with other places in the history', async () => {
    const db = seededDb();
    const { routineId, smartFit, bluefit } = setup(db);
    finishEarlierWorkout(db, routineId, { day: day(26), workLoad: 70_000, placeId: smartFit });
    finishEarlierWorkout(db, routineId, { day: day(27), workLoad: 60_000, placeId: bluefit });
    const { result } = await renderLogSet(
      db,
      startTestWorkout(db, { routineId, placeId: smartFit }),
    );
    await toFirstWorkSet(result);
    await act(async () => result.current.setLoad(65_000));

    expect(result.current.lastTime.lastText).toBe('última vez 70 kg × 8');
    expect(result.current.lastTime.diffs).toEqual([
      { field: 'load', direction: 'down', text: '5 kg', spoken: '5 kg a menos' },
    ]);
  });

  it('follows a change of the place of the workout at once', async () => {
    const db = seededDb();
    const { routineId, smartFit, bluefit } = setup(db);
    finishEarlierWorkout(db, routineId, { day: day(26), workLoad: 70_000, placeId: smartFit });
    finishEarlierWorkout(db, routineId, { day: day(27), workLoad: 60_000, placeId: bluefit });
    const workoutId = startTestWorkout(db, { routineId, placeId: smartFit });
    const { result } = await renderLogSet(db, workoutId);
    await toFirstWorkSet(result);
    expect(result.current.loadGrams).toBe(70_000);

    setWorkoutPlace(db, workoutId, bluefit);
    await act(async () => notifyWorkoutsChanged());
    expect(result.current.workout?.placeId).toBe(bluefit);
    expect(result.current.lastTime.lastText).toBe('última vez 60 kg × 8');
    expect(result.current.loadGrams).toBe(60_000);
    await act(async () => result.current.setLoad(62_500));
    expect(result.current.lastTime.diffs.map((diff) => diff.direction)).toEqual(['up']);

    // No place: nothing was done without place, so the reference is the most recent one elsewhere.
    setWorkoutPlace(db, workoutId, null);
    await act(async () => notifyWorkoutsChanged());
    expect(result.current.lastTime.lastText).toBe('última vez 60 kg × 8');
    expect(result.current.lastTime.diffs).toEqual([]);
    expect(result.current.canToggleLast).toBe(false);
  });

  it('keeps the numbers typed on the card when the place of the workout changes, and the line follows the new place', async () => {
    const db = seededDb();
    const { routineId, smartFit, bluefit } = setup(db);
    finishEarlierWorkout(db, routineId, { day: day(26), workLoad: 70_000, placeId: smartFit });
    finishEarlierWorkout(db, routineId, { day: day(27), workLoad: 60_000, placeId: bluefit });
    const workoutId = startTestWorkout(db, { routineId, placeId: smartFit });
    const { result } = await renderLogSet(db, workoutId);
    await toFirstWorkSet(result);
    await act(async () => result.current.setLoad(72_500));
    await act(async () => result.current.setReps(9));
    expect(result.current.lastTime.lastText).toBe('última vez 70 kg × 8');

    setWorkoutPlace(db, workoutId, bluefit);
    await act(async () => notifyWorkoutsChanged());
    expect(result.current.lastTime.lastText).toBe('última vez 60 kg × 8');
    expect(result.current.loadGrams).toBe(72_500);
    expect(result.current.reps).toBe(9);
    expect(result.current.lastTime.diffs.map((diff) => diff.field)).toEqual(['load', 'reps']);

    // No place: the reference is now one done elsewhere, with no arrows; what was typed stays.
    setWorkoutPlace(db, workoutId, null);
    await act(async () => notifyWorkoutsChanged());
    expect(result.current.lastTime.lastText).toBe('última vez 60 kg × 8');
    expect(result.current.lastTime.diffs).toEqual([]);
    expect(result.current.loadGrams).toBe(72_500);
    expect(result.current.reps).toBe(9);
  });

  it('turns the comparison off when the new place has no last time, and leaves it off when one exists again', async () => {
    const db = seededDb();
    const { routineId, smartFit, bluefit } = setup(db);
    finishEarlierWorkout(db, routineId, { day: day(26), workLoad: 70_000, placeId: smartFit });
    const workoutId = startTestWorkout(db, { routineId, placeId: smartFit });
    const { result } = await renderLogSet(db, workoutId);
    await act(async () => result.current.toggleLast());
    expect(result.current.showLast).toBe(true);
    expect(result.current.lastLabel).toBe('26/11');

    // The exercise was never done at Bluefit: there is no last time, and the user cannot turn it off.
    setWorkoutPlace(db, workoutId, bluefit);
    await act(async () => notifyWorkoutsChanged());
    expect(result.current.canToggleLast).toBe(false);
    expect(result.current.showLast).toBe(false);
    expect(result.current.lastLabel).toBeUndefined();

    // Back where it was done: the comparison stays off until the user turns it on.
    setWorkoutPlace(db, workoutId, smartFit);
    await act(async () => notifyWorkoutsChanged());
    expect(result.current.canToggleLast).toBe(true);
    expect(result.current.showLast).toBe(false);
    expect(result.current.lastLabel).toBeUndefined();
    await act(async () => result.current.toggleLast());
    expect(result.current.showLast).toBe(true);
    expect(result.current.lastLabel).toBe('26/11');
  });

  it('writes a reference elsewhere in the load type of the card', async () => {
    const db = seededDb();
    const { routineId, smartFit, bluefit } = setup(db);
    finishEarlierWorkout(db, routineId, { day: day(26), workLoad: 35_000, placeId: bluefit });
    setExerciseLoadType(db, exerciseId(db, REMADA), 'per_side');
    const { result } = await renderLogSet(
      db,
      startTestWorkout(db, { routineId, placeId: smartFit }),
    );
    expect(result.current.loadType).toBe('per_side');
    expect(result.current.loadGrams).toBe(12_500); // the warm-up: 25 kg in total, 12,5 on each side
    await toFirstWorkSet(result);

    expect(result.current.loadGrams).toBe(17_500);
    expect(result.current.lastTime.lastText).toBe('última vez 17,5 kg × 8');
    await act(async () => result.current.setLoad(20_000));
    expect(result.current.lastTime.diffs).toEqual([]);
  });

  it('reads the last time of a finished workout at its place and before it, both at once', async () => {
    const db = seededDb();
    const { routineId, smartFit, bluefit } = setup(db);
    finishEarlierWorkout(db, routineId, { day: day(24), workLoad: 60_000, placeId: smartFit });
    finishEarlierWorkout(db, routineId, { day: day(25), workLoad: 65_000, placeId: bluefit });
    const opened = finishEarlierWorkout(db, routineId, {
      day: day(26),
      workLoad: 70_000,
      placeId: smartFit,
    });
    finishEarlierWorkout(db, routineId, { day: day(28), workLoad: 90_000, placeId: smartFit });
    const read = jest.spyOn(workoutQueries, 'getLastTimes');
    try {
      const { result } = await renderLogSet(db, opened);

      expect(read).toHaveBeenCalledWith(
        db,
        expect.objectContaining({
          placeId: smartFit,
          before: { date: '2026-11-26', startedAt: day(26).getTime() },
        }),
      );
      await act(async () => result.current.toggleLast());
      // Not the newer one at the same place (90), not the one between at another place (65).
      expect(result.current.lastLabel).toBe('24/11');
      expect(result.current.items[1]?.last).toMatchObject({ loadGrams: 60_000 });
    } finally {
      read.mockRestore();
    }
  });
});
