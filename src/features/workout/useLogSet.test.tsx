import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DbProvider } from '@/db/DbProvider';
import { finishWorkout } from '@/db/repositories/workoutLifecycle';
import { completeSet, getWorkout, removeSet } from '@/db/repositories/workouts';
import { settings } from '@/db/schema';
import type { Db } from '@/db/types';
import { ErrorSinkRegistration } from '@/errors/ErrorSinkRegistration';
import { listErrors } from '@/errors/errorLog';
import {
  exerciseDraft,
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

// Every focus effect that is mounted, so a test can take the screen out of focus and back.
const mockFocusEffects = new Set<() => void>();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useFocusEffect: (effect: () => void) =>
      useEffect(() => {
        mockFocusEffects.add(effect);
        effect();
        return () => {
          mockFocusEffects.delete(effect);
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

/** The last time of the first exercise: 26/11, done as 25 × 10, 70 × 8, 72,5 × 8 and 75 × 6. */
function finishEarlierWorkout(db: Db, routineId: string): void {
  const startedAt = new Date(2026, 10, 26, 18).getTime();
  const id = startTestWorkout(db, { routineId, now: startedAt });
  const done = [
    [25_000, 10],
    [70_000, 8],
    [72_500, 8],
    [75_000, 6],
  ] as const;
  setsOf(db, id).forEach((set, index) => {
    const [loadGrams, reps] = done[index] ?? [0, 1];
    completeSet(db, set.id, { kind: set.kind, loadGrams, reps }, startedAt + (index + 1) * 60_000);
  });
  finishWorkout(db, id);
}

/** A workout whose first exercise has 1 warm-up and 3 work sets, and whose second has 1 work set. */
function startWorkout(db: Db, opts: { afterEarlier?: boolean } = {}): string {
  const routineId = saveTestRoutine(db, {
    variations: [
      {
        exercises: [
          exerciseDraft(db, 'Remada curvada com barra', [warmupSet, workSet, workSet, workSet]),
          exerciseDraft(db, 'Voador', [workSet]),
        ],
      },
    ],
  });
  if (opts.afterEarlier) finishEarlierWorkout(db, routineId);
  return startTestWorkout(db, { routineId });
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
      'aquec. 1',
      'trab. 1',
      'trab. 2',
      'trab. 3',
      'série',
    ]);
    expect(result.current.menu).toBe('remove');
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

  it('fills the numbers from the last time and applies today’s load difference, with no note', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db, { afterEarlier: true });
    const { result } = await renderLogSet(db, workoutId);
    expect(result.current.loadGrams).toBe(25_000);
    expect(result.current.reps).toBe(10);

    await act(async () => result.current.confirm());
    expect(result.current.kind).toBe('work');
    await act(async () => result.current.setLoad(72_500));
    await act(async () => result.current.confirm());

    expect(result.current.ordinal).toBe(2);
    expect(result.current.loadGrams).toBe(75_000);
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

  it('follows the number being typed on the pad', async () => {
    const db = seededDb();
    const { result } = await renderLogSet(db, startWorkout(db, { afterEarlier: true }));

    expect(result.current.lastTimeWith({ loadGrams: 30_000 }).diffs).toEqual([
      { field: 'load', direction: 'up', text: '5 kg', spoken: '5 kg a mais' },
    ]);
    expect(result.current.lastTimeWith({ reps: 12 }).diffs).toEqual([
      { field: 'reps', direction: 'up', text: '2 reps', spoken: '2 repetições a mais' },
    ]);
    expect(result.current.lastTimeWith({}).diffs).toEqual([]);
    expect(result.current.lastTime.diffs).toEqual([]);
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
      'aquec. 1',
      'trab. 1',
      'trab. 2',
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
    expect(result.current.menu).toBeNull();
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

  it('confirms with the numbers of the pad in place of the ones on the card', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);

    expect(result.current.canConfirmWith({ reps: 0 })).toBe(false);
    expect(result.current.canConfirmWith({ loadGrams: 22_500 })).toBe(true);
    await act(async () => result.current.confirm({ loadGrams: 22_500, reps: 9 }));

    expect(setsOf(db, workoutId)[0]).toMatchObject({ loadGrams: 22_500, reps: 9 });
    expect(result.current.ordinal).toBe(1);
    expect(result.current.kind).toBe('work');
  });

  it('ignores every write for the cooldown after one went through, then accepts them again', async () => {
    const db = seededDb();
    const workoutId = startWorkout(db);
    const { result } = await renderLogSet(db, workoutId);
    clock.mockReturnValue(10_000);
    await act(async () => result.current.confirm());
    const [first] = setsOf(db, workoutId);

    clock.mockReturnValue(10_000 + WRITE_COOLDOWN_MS - 1);
    await act(async () => result.current.pressItem(first?.id ?? ''));
    await act(async () => result.current.uncomplete());
    expect(setsOf(db, workoutId)[0]?.completedAt).not.toBeNull();

    clock.mockReturnValue(10_000 + WRITE_COOLDOWN_MS);
    await act(async () => result.current.uncomplete());
    expect(setsOf(db, workoutId)[0]?.completedAt).toBeNull();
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
    expect(result.current.menu).toBe('uncomplete');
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
});
