import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Vibration } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DbProvider } from '@/db/DbProvider';
import { saveRoutine } from '@/db/repositories/routines';
import { finishWorkout } from '@/db/repositories/workoutLifecycle';
import { completePart } from '@/db/repositories/workoutParts';
import { completeSet, getWorkout } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { applyParts } from '@/domain/techniques/ops';
import type { Technique } from '@/domain/techniques/types';
import { ErrorSinkRegistration } from '@/errors/ErrorSinkRegistration';
import { exerciseDraft, routineDraft, seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';
import { ToastProvider } from '@/ui/toast/ToastProvider';

import { useLogSet } from './useLogSet';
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

function restPause(): Technique {
  const technique = applyParts(null, 'rest_pause', {
    plannedLoadGrams: 60000,
    plannedReps: 10,
    loadGrams: null,
    reps: null,
  });
  return {
    ...technique,
    parts: {
      ...technique.parts!,
      items: technique.parts!.items.map((part, i) => ({ ...part, plannedReps: [10, 4, 3][i]! })),
    },
  };
}

function startWithRestPause(db: Db): string {
  const base = routineDraft(db);
  const routineId = saveRoutine(db, {
    draft: {
      ...base,
      variations: [
        {
          name: null,
          exercises: [
            exerciseDraft(db, 'Leg press 45°', [
              { kind: 'work', loadGrams: 60000, reps: 10, technique: restPause() },
              { kind: 'work', loadGrams: 60000, reps: 10 },
            ]),
          ],
        },
      ],
    },
  }).id;
  return startTestWorkout(db, { routineId });
}

async function render(db: Db, workoutId: string) {
  return renderHook(() => useLogSet(workoutId, 0), { wrapper: wrapperFor(db) });
}

describe('useLogSet with parts', () => {
  it('shows the planned first part and the strip of three parts', async () => {
    const db = seededDb();
    const hook = await render(db, startWithRestPause(db));
    const logSet = hook.result.current;
    expect(logSet.parts?.index).toBe(0);
    expect(logSet.parts?.chips.map((chip) => [chip.label, chip.state, chip.text])).toEqual([
      ['1ª parte', 'current', '10'],
      ['2ª parte', 'pending', '4'],
      ['3ª parte', 'pending', '3'],
    ]);
    expect(logSet).toMatchObject({
      loadGrams: 60000,
      reps: 10,
      canConfirm: true,
      pauseSeconds: 15,
    });
    expect(logSet.parts?.last).toBe(false);
  });

  it('moves the part on each conclusion and completes the set with the third', async () => {
    const db = seededDb();
    const workoutId = startWithRestPause(db);
    const hook = await render(db, workoutId);
    await act(async () => hook.result.current.confirm());
    expect(hook.result.current.parts?.index).toBe(1);
    expect(hook.result.current.parts?.chips[0]?.state).toBe('done');
    expect(hook.result.current).toMatchObject({ loadGrams: 60000, reps: 4 });
    await act(async () => hook.result.current.confirm());
    expect(hook.result.current.parts).toMatchObject({ index: 2, last: true });
    await act(async () => hook.result.current.confirm());
    const set = getWorkout(db, workoutId)!.exercises[0]!.sets[0]!;
    expect(set).toMatchObject({ reps: 17 });
    expect(set.completedAt).not.toBeNull();
    // the plain set of the turn comes next, with no strip
    expect(hook.result.current.parts).toBeNull();
    expect(hook.result.current.technique).toBeNull();
  });

  it('ends the set at a part with 0 repetitions, and not at the first', async () => {
    const db = seededDb();
    const workoutId = startWithRestPause(db);
    const hook = await render(db, workoutId);
    await act(async () => hook.result.current.setReps(0));
    expect(hook.result.current.canConfirm).toBe(false);
    await act(async () => hook.result.current.setReps(9));
    await act(async () => hook.result.current.confirm());
    await act(async () => hook.result.current.setReps(0));
    expect(hook.result.current.canConfirm).toBe(true);
    await act(async () => hook.result.current.confirm());
    const set = getWorkout(db, workoutId)!.exercises[0]!.sets[0]!;
    expect(set.technique?.parts?.items.map((part) => part.reps)).toEqual([9, 0]);
    expect(set.completedAt).not.toBeNull();
  });

  it('opens a done part in the correction mode', async () => {
    const db = seededDb();
    const workoutId = startWithRestPause(db);
    const hook = await render(db, workoutId);
    await act(async () => hook.result.current.confirm());
    await act(async () => hook.result.current.choosePart(0));
    expect(hook.result.current).toMatchObject({ mode: 'correct', reps: 10, canConfirm: false });
    await act(async () => hook.result.current.setReps(11));
    await act(async () => hook.result.current.confirm());
    const set = getWorkout(db, workoutId)!.exercises[0]!.sets[0]!;
    expect(set.technique?.parts?.items[0]?.reps).toBe(11);
  });
});

function startWithDropSet(db: Db): string {
  const base = routineDraft(db);
  const drop = applyParts(null, 'drop_set', {
    plannedLoadGrams: 60000,
    plannedReps: 8,
    loadGrams: null,
    reps: null,
  });
  const routineId = saveRoutine(db, {
    draft: {
      ...base,
      variations: [
        {
          name: null,
          exercises: [
            exerciseDraft(db, 'Leg press 45°', [
              { kind: 'work', loadGrams: 60000, reps: 8, technique: drop },
            ]),
          ],
        },
      ],
    },
  }).id;
  return startTestWorkout(db, { routineId });
}

describe('the dumbbell bar with a set in parts', () => {
  it('shows a pending set in parts as any pending set, and the repetitions so far once a part is done', async () => {
    const db = seededDb();
    const workoutId = startWithRestPause(db);
    const hook = await render(db, workoutId);
    const first = () => hook.result.current.items[0]!;
    expect(first().today).toBe('now');
    expect(first().nowValues).toBeUndefined();
    expect(hook.result.current.items[1]!.today).toBeNull();
    await act(async () => hook.result.current.confirm());
    await act(async () => hook.result.current.skipPause());
    await act(async () => hook.result.current.setReps(5));
    await act(async () => hook.result.current.confirm());
    await act(async () => hook.result.current.skipPause());
    // two of three parts done: 10 + 5, and the load of the third part
    expect(first().today).toBe('now');
    expect(first().nowValues).toMatchObject({ loadGrams: 60000, reps: 15 });
  });

  it('keeps the first-part load on the bar while a drop set is under way (C5, mockup 234)', async () => {
    const db = seededDb();
    const workoutId = startWithDropSet(db);
    const hook = await render(db, workoutId);
    // The 1st part at 60 kg × 8, then the 2nd part on the card at 45 kg.
    await act(async () => hook.result.current.confirm());
    await act(async () => hook.result.current.setLoad(45000));
    expect(hook.result.current.items[0]!.nowValues).toMatchObject({ loadGrams: 60000, reps: 8 });
  });

  it('shows a done set in parts by its summary: the first load and the total', async () => {
    const db = seededDb();
    const workoutId = startWithDropSet(db);
    const hook = await render(db, workoutId);
    await act(async () => hook.result.current.confirm());
    await act(async () => hook.result.current.setLoad(45000));
    await act(async () => hook.result.current.setReps(6));
    await act(async () => hook.result.current.confirm());
    await act(async () => hook.result.current.setLoad(30000));
    await act(async () => hook.result.current.setReps(4));
    await act(async () => hook.result.current.confirm());
    expect(hook.result.current.items[0]!.today).toMatchObject({ loadGrams: 60000, reps: 18 });
    expect(hook.result.current.items[0]!.nowValues).toBeUndefined();
  });
});

describe('the technique of the set on the card', () => {
  function startPlain(db: Db): string {
    const base = routineDraft(db);
    const routineId = saveRoutine(db, {
      draft: {
        ...base,
        variations: [
          {
            name: null,
            exercises: [
              exerciseDraft(db, 'Leg press 45°', [{ kind: 'work', loadGrams: 60000, reps: 10 }]),
            ],
          },
        ],
      },
    }).id;
    return startTestWorkout(db, { routineId });
  }

  it('turns parts on for a plain work set, and the card records them', async () => {
    const db = seededDb();
    const workoutId = startPlain(db);
    const hook = await render(db, workoutId);
    expect(hook.result.current).toMatchObject({ techniqueAllowed: true, parts: null });
    expect(hook.result.current.techniqueNumbers).toMatchObject({
      plannedLoadGrams: 60000,
      plannedReps: 10,
    });
    await act(async () =>
      hook.result.current.setTechnique(
        applyParts(null, 'drop_set', hook.result.current.techniqueNumbers),
      ),
    );
    expect(hook.result.current.parts?.chips).toHaveLength(3);
    expect(hook.result.current.parts?.index).toBe(0);
  });

  it('adds a part at the end and notes the number of an extra', async () => {
    const db = seededDb();
    const workoutId = startWithRestPause(db);
    const hook = await render(db, workoutId);
    await act(async () => hook.result.current.addPart());
    expect(hook.result.current.parts?.chips).toHaveLength(4);
    await act(async () =>
      hook.result.current.setTechnique({
        ...hook.result.current.technique!,
        extras: [{ kind: 'partials', plannedAmount: null, amount: null }],
      }),
    );
    await act(async () => hook.result.current.setExtraAmount('partials', 3));
    const set = getWorkout(db, workoutId)!.exercises[0]!.sets[0]!;
    expect(set.technique?.extras).toEqual([{ kind: 'partials', plannedAmount: null, amount: 3 }]);
  });

  it('takes the technique off', async () => {
    const db = seededDb();
    const workoutId = startWithRestPause(db);
    const hook = await render(db, workoutId);
    await act(async () => hook.result.current.setTechnique(null));
    expect(hook.result.current.parts).toBeNull();
    expect(getWorkout(db, workoutId)!.exercises[0]!.sets[0]!.technique ?? null).toBeNull();
  });
});

describe('useLogSet: the difference of a part (mockup 241 · Tela 2)', () => {
  function routineWith(db: Db, sets: Parameters<typeof exerciseDraft>[2]): string {
    const base = routineDraft(db);
    return saveRoutine(db, {
      draft: {
        ...base,
        variations: [{ name: null, exercises: [exerciseDraft(db, 'Leg press 45°', sets)] }],
      },
    }).id;
  }
  const diffs = (hook: Awaited<ReturnType<typeof render>>) =>
    hook.result.current.lastTime.diffs.map((diff) => [diff.field, diff.direction]);

  it('measures a part against the same part of the set last time', async () => {
    const db = seededDb();
    const routineId = routineWith(db, [
      { kind: 'work', loadGrams: 60000, reps: 10, technique: restPause() },
    ]);
    const startedAt = new Date(2026, 10, 26, 18).getTime();
    const first = startTestWorkout(db, { routineId, now: startedAt });
    const setId = getWorkout(db, first)!.exercises[0]!.sets[0]!.id;
    [10, 4, 3].forEach((reps, part) =>
      completePart(db, setId, part, { loadGrams: 60000, reps }, startedAt + (part + 1) * 60_000),
    );
    finishWorkout(db, first);

    const hook = await render(
      db,
      startTestWorkout(db, { routineId, now: new Date(2026, 10, 27, 18).getTime() }),
    );
    expect(hook.result.current).toMatchObject({ loadGrams: 60000, reps: 10 });
    expect(diffs(hook)).toEqual([]);
    await act(async () => hook.result.current.setLoad(62500));
    expect(diffs(hook)).toEqual([['load', 'up']]);
    await act(async () => hook.result.current.confirm());
    // the 2nd part did 60 × 4 last time; today it keeps the 62,5 of the first
    await act(async () => hook.result.current.setReps(5));
    expect(diffs(hook)).toEqual([
      ['load', 'up'],
      ['reps', 'up'],
    ]);
  });

  it('shows no difference for a part when the set last time had no parts', async () => {
    const db = seededDb();
    const routineId = routineWith(db, [{ kind: 'work', loadGrams: 60000, reps: 10 }]);
    const startedAt = new Date(2026, 10, 26, 18).getTime();
    const first = startTestWorkout(db, { routineId, now: startedAt });
    const setId = getWorkout(db, first)!.exercises[0]!.sets[0]!.id;
    completeSet(db, setId, { kind: 'work', loadGrams: 60000, reps: 10 }, startedAt + 60_000);
    finishWorkout(db, first);

    const hook = await render(
      db,
      startTestWorkout(db, { routineId, now: new Date(2026, 10, 27, 18).getTime() }),
    );
    await act(async () => hook.result.current.setReps(8));
    expect(diffs(hook)).toEqual([['reps', 'down']]);
    await act(async () =>
      hook.result.current.setTechnique(
        applyParts(null, 'drop_set', hook.result.current.techniqueNumbers),
      ),
    );
    await act(async () => hook.result.current.setReps(8));
    expect(diffs(hook)).toEqual([]);
  });
});

describe('the short pause between parts', () => {
  let vibrate: jest.SpyInstance;
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
  });
  afterEach(() => {
    jest.useRealTimers();
    vibrate.mockRestore();
  });

  it('starts after a middle part of a rest-pause and ends at zero with one vibration', async () => {
    const db = seededDb();
    const hook = await render(db, startWithRestPause(db));
    await act(async () => hook.result.current.confirm());
    expect(hook.result.current.pause).toMatchObject({ next: '2ª parte · 60 kg × 4' });
    expect(Math.round(hook.result.current.pause!.secondsLeft)).toBe(15);
    await act(async () => {
      jest.advanceTimersByTime(15_000);
    });
    expect(hook.result.current.pause).toBeNull();
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(hook.result.current.parts?.index).toBe(1);
  });

  it('is skipped with no vibration', async () => {
    const db = seededDb();
    const hook = await render(db, startWithRestPause(db));
    await act(async () => hook.result.current.confirm());
    await act(async () => hook.result.current.skipPause());
    expect(hook.result.current.pause).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(20_000);
    });
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('never starts in a drop set', async () => {
    const db = seededDb();
    const hook = await render(db, startWithDropSet(db));
    await act(async () => hook.result.current.confirm());
    expect(hook.result.current.parts?.index).toBe(1);
    expect(hook.result.current.pause).toBeNull();
  });

  it('changes the pause of this set from the pause chip', async () => {
    const db = seededDb();
    const workoutId = startWithRestPause(db);
    const hook = await render(db, workoutId);
    await act(async () => hook.result.current.setPauseSeconds(30));
    expect(hook.result.current.pauseSeconds).toBe(30);
    await act(async () => hook.result.current.confirm());
    expect(Math.round(hook.result.current.pause!.secondsLeft)).toBe(30);
    expect(getWorkout(db, workoutId)!.exercises[0]!.sets[0]!.technique?.parts?.pauseSeconds).toBe(
      30,
    );
  });

  it('is not there after a remount', async () => {
    const db = seededDb();
    const workoutId = startWithRestPause(db);
    const first = await render(db, workoutId);
    await act(async () => first.result.current.confirm());
    expect(first.result.current.pause).not.toBeNull();
    first.unmount();
    const second = await render(db, workoutId);
    expect(second.result.current.pause).toBeNull();
    expect(second.result.current.parts?.index).toBe(1);
  });
});
