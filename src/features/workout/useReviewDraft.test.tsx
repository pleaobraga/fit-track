import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { DbProvider } from '@/db/DbProvider';
import { savePlaceVariation } from '@/db/repositories/placeRoutines';
import { createPlace, setWorkoutPlace } from '@/db/repositories/places';
import type { Db } from '@/db/types';
import { finishTestWorkout } from '@/testing/analysisFixtures';
import {
  exerciseDraft,
  exerciseId,
  routineDraft,
  saveTestRoutine,
  seededDb,
} from '@/testing/routineFixtures';

import {
  addToReview,
  moveInReview,
  removeFromReview,
  replaceInReview,
  reviewExercises,
  toStartInput,
  useReviewDraft,
} from './useReviewDraft';

function setup() {
  const db = seededDb();
  const draft = routineDraft(db);
  const swim = { id: exerciseId(db, 'Voador'), name: 'Voador', groupName: 'Peito' };
  const other = {
    id: exerciseId(db, 'Supino reto com halteres'),
    name: 'Supino',
    groupName: 'Peito',
  };
  return { db, draft, swim, other };
}

describe('reviewExercises', () => {
  it('lists the exercises and planned sets of the chosen variation', () => {
    const { draft } = setup();

    const first = reviewExercises(draft, 0);
    const second = reviewExercises(draft, 1);

    expect(first.map((item) => item.exerciseName)).toEqual([
      'Leg press 45°',
      'Remada curvada com barra',
      'Puxada alta pela frente',
      'Rosca direta com barra',
    ]);
    expect(first[0]).toMatchObject({
      groupName: 'Quadríceps',
      sets: [
        { kind: 'warmup', loadGrams: 20000, reps: 12 },
        { kind: 'work', loadGrams: 80000, reps: 10 },
        { kind: 'work', loadGrams: 80000, reps: 10 },
      ],
    });
    expect(second.map((item) => item.exerciseName)).toEqual(['Agachamento livre']);
    expect(new Set(first.map((item) => item.key)).size).toBe(first.length);
  });
});

describe('replaceInReview', () => {
  it('replaces an exercise keeping the set kinds, clearing the forecast and remembering the original', () => {
    const { draft, swim } = setup();
    const list = reviewExercises(draft, 0);
    const [target, ...rest] = list;

    const result = replaceInReview(list, target?.key ?? '', swim);

    expect(result[0]).toMatchObject({
      key: target?.key,
      exerciseId: swim.id,
      exerciseName: 'Voador',
      groupName: 'Peito',
      originalExerciseId: target?.exerciseId,
      sets: [
        { kind: 'warmup', loadGrams: null, reps: null },
        { kind: 'work', loadGrams: null, reps: null },
        { kind: 'work', loadGrams: null, reps: null },
      ],
    });
    expect(result.slice(1)).toEqual(rest);
    // The list it came from is untouched.
    expect(list[0]?.exerciseName).toBe('Leg press 45°');
  });

  it('keeps the first original when replaced twice, and none for an exercise added here', () => {
    const { draft, swim, other } = setup();
    const list = reviewExercises(draft, 0);
    const first = list[0];

    const twice = replaceInReview(
      replaceInReview(list, first?.key ?? '', swim),
      first?.key ?? '',
      other,
    );
    expect(twice[0]?.exerciseId).toBe(other.id);
    expect(twice[0]?.originalExerciseId).toBe(first?.exerciseId);

    const added = addToReview(list, [swim]);
    const addedKey = added[added.length - 1]?.key ?? '';
    const replaced = replaceInReview(added, addedKey, other);
    expect(replaced[replaced.length - 1]).toMatchObject({
      exerciseId: other.id,
      originalExerciseId: null,
    });
    // Neither the swapped nor the added exercise names an original in what is started.
    expect(toStartInput('r', 0, replaced, null).exercises.at(-1)?.originalExerciseId).toBeNull();
    expect(toStartInput('r', 0, twice, null).exercises[0]?.originalExerciseId).toBe(
      first?.exerciseId,
    );
  });
});

describe('addToReview', () => {
  it('adds exercises at the end with two work sets and no forecast', () => {
    const { draft, swim, other } = setup();
    const list = reviewExercises(draft, 1);

    const result = addToReview(list, [swim, other]);

    expect(result).toHaveLength(3);
    expect(result.slice(0, 1)).toEqual(list);
    expect(result.slice(1)).toMatchObject([
      {
        exerciseId: swim.id,
        exerciseName: 'Voador',
        originalExerciseId: null,
        sets: [
          { kind: 'work', loadGrams: null, reps: null },
          { kind: 'work', loadGrams: null, reps: null },
        ],
      },
      { exerciseId: other.id, sets: [{ kind: 'work' }, { kind: 'work' }] },
    ]);
    expect(new Set(result.map((item) => item.key)).size).toBe(3);
  });

  it('never reuses the key of an exercise that is still in the list', () => {
    const { draft, swim, other } = setup();
    const once = addToReview(reviewExercises(draft, 1), [swim, other]);
    const withoutFirst = removeFromReview(once, once[1]?.key ?? '');

    const again = addToReview(withoutFirst, [swim]);

    expect(new Set(again.map((item) => item.key)).size).toBe(again.length);
  });
});

describe('removeFromReview', () => {
  it('drops only the row with the key', () => {
    const { draft } = setup();
    const list = reviewExercises(draft, 0);

    const result = removeFromReview(list, list[1]?.key ?? '');

    expect(result.map((item) => item.exerciseName)).toEqual([
      'Leg press 45°',
      'Puxada alta pela frente',
      'Rosca direta com barra',
    ]);
  });
});

describe('toStartInput', () => {
  it('builds the start input in list order', () => {
    const { draft, swim } = setup();
    const list = addToReview(
      replaceInReview(reviewExercises(draft, 0), reviewExercises(draft, 0)[1]?.key ?? '', swim),
      [{ id: 'x', name: 'X', groupName: 'Peito' }],
    );

    const input = toStartInput('routine-1', 0, list, null);

    expect(input.routineId).toBe('routine-1');
    expect(input.variationIndex).toBe(0);
    expect(input.exercises.map((item) => item.exerciseId)).toEqual([
      list[0]?.exerciseId,
      swim.id,
      list[2]?.exerciseId,
      list[3]?.exerciseId,
      'x',
    ]);
    // Only the swapped exercise names an original: the others are as the routine has them.
    expect(input.exercises.map((item) => item.originalExerciseId)).toEqual([
      null,
      list[1]?.originalExerciseId,
      null,
      null,
      null,
    ]);
    expect(input.exercises[1]?.sets).toEqual([
      { kind: 'warmup', loadGrams: null, reps: null },
      { kind: 'work', loadGrams: null, reps: null },
      { kind: 'work', loadGrams: null, reps: null },
    ]);
    expect(input.exercises[0]?.sets).toEqual(list[0]?.sets);
  });

  it('puts the place in the input that starts the workout', () => {
    const { draft } = setup();
    const list = reviewExercises(draft, 0);

    expect(toStartInput('routine-1', 0, list, 'p1').placeId).toBe('p1');
    expect(toStartInput('routine-1', 0, list, null).placeId).toBeNull();
  });
});

describe('moveInReview', () => {
  it('moves a review row and keeps its key, swap and planned sets', () => {
    const { db, draft, swim } = setup();
    const swapped = replaceInReview(reviewExercises(draft, 0), 'planned-0', swim);
    const [first, second, third, fourth] = swapped;

    const result = moveInReview(swapped, 0, 2);

    expect(result.map((item) => item.key)).toEqual([
      'planned-1',
      'planned-2',
      'planned-0',
      'planned-3',
    ]);
    expect(result[2]).toEqual(first);
    expect(result[2]).toMatchObject({
      exerciseId: swim.id,
      originalExerciseId: exerciseId(db, 'Leg press 45°'),
    });
    expect(result[0]).toBe(second);
    expect(result[1]).toBe(third);
    expect(result[3]).toBe(fourth);
    expect(swapped[0]).toBe(first);
  });

  it('leaves the list as it was for a position outside it', () => {
    const { draft } = setup();
    const list = reviewExercises(draft, 0);

    expect(moveInReview(list, 0, 9)).toEqual(list);
  });
});

/** Ended workouts of the routine, one per day: at Smart Fit on 20/11, without place on 22/11. */
function workoutsAt(db: Db, routineId: string, days: { day: number; placeId: string | null }[]) {
  for (const { day, placeId } of days) {
    const id = finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 10, day, 18, 20),
      done: [{ exercise: 'Leg press 45°', sets: [{ kind: 'work', loadGrams: 80000, reps: 10 }] }],
    });
    setWorkoutPlace(db, id, placeId);
  }
}

async function renderDraft(db: Db, routineId: string) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <DbProvider db={db}>{children}</DbProvider>
  );
  return renderHook(() => useReviewDraft(routineId), { wrapper });
}

describe('useReviewDraft place', () => {
  it('opens on the place of the most recent workout, and without place when that one had none', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const smartFit = createPlace(db, 'Smart Fit Centro');
    const bluefit = createPlace(db, 'Bluefit Savassi');
    workoutsAt(db, routineId, [
      { day: 20, placeId: smartFit.id },
      { day: 22, placeId: null },
    ]);

    const { result } = await renderDraft(db, routineId);
    expect(result.current.review?.place).toBeNull();

    workoutsAt(db, routineId, [{ day: 23, placeId: bluefit.id }]);
    const again = await renderDraft(db, routineId);
    expect(again.result.current.review?.place).toEqual(bluefit);
  });

  it('opens without place when there is no workout', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    createPlace(db, 'Smart Fit Centro');

    const { result } = await renderDraft(db, routineId);

    expect(result.current.review?.place).toBeNull();
  });

  it('changes the place, keeping the list as changed', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const bluefit = createPlace(db, 'Bluefit Savassi');
    const { result } = await renderDraft(db, routineId);
    const removed = result.current.review?.list[1];
    await act(async () => result.current.remove(removed?.key ?? ''));
    const before = result.current.review?.list;

    await act(async () => result.current.selectPlace(bluefit));

    expect(result.current.review?.place).toEqual(bluefit);
    expect(result.current.review?.list).toEqual(before);
    expect(result.current.review?.list.map((item) => item.key)).not.toContain(removed?.key);

    await act(async () => result.current.selectPlace(null));
    expect(result.current.review?.place).toBeNull();
  });

  it('keeps the place when another variation or routine is chosen', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const otherId = saveTestRoutine(db, { name: 'Ficha B' });
    const smartFit = createPlace(db, 'Smart Fit Centro');
    const bluefit = createPlace(db, 'Bluefit Savassi');
    workoutsAt(db, routineId, [{ day: 20, placeId: smartFit.id }]);
    const { result } = await renderDraft(db, routineId);
    await act(async () => result.current.selectPlace(bluefit));

    await act(async () => result.current.selectRoutine(otherId));
    expect(result.current.review?.routineId).toBe(otherId);
    expect(result.current.review?.place).toEqual(bluefit);

    await act(async () => result.current.selectRoutine(routineId));
    await act(async () => result.current.selectVariation(1));
    expect(result.current.review?.variationIndex).toBe(1);
    expect(result.current.review?.place).toEqual(bluefit);
  });
});

describe("useReviewDraft and the place's own list", () => {
  /** Gives the place its own list of the variation, with these exercises. */
  function ownList(
    db: Db,
    routineId: string,
    placeId: string,
    variationIndex: number,
    names: string[],
  ) {
    savePlaceVariation(db, {
      routineId,
      placeId,
      variationIndex,
      exercises: names.map((name) => exerciseDraft(db, name)),
    });
  }

  function shown(result: { current: ReturnType<typeof useReviewDraft> }): string[] {
    return (result.current.review?.list ?? []).map((item) => item.exerciseName);
  }

  const BLUEFIT_A1 = ['Agachamento livre', 'Remada curvada com barra', 'Puxada alta pela frente'];
  const ROUTINE_A1 = [
    'Leg press 45°',
    'Remada curvada com barra',
    'Puxada alta pela frente',
    'Rosca direta com barra',
  ];

  it('opens on the list of the place of the most recent workout, when it has its own', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const bluefit = createPlace(db, 'Bluefit Savassi');
    workoutsAt(db, routineId, [{ day: 20, placeId: bluefit.id }]);
    ownList(db, routineId, bluefit.id, 1, ['Leg press 45°']);
    const { result } = await renderDraft(db, routineId);
    expect(result.current.review?.variationIndex).toBe(1);
    expect(shown(result)).toEqual(['Leg press 45°']);
  });

  it("opens on the routine's list when the most recent workout was without place", async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const bluefit = createPlace(db, 'Bluefit Savassi');
    workoutsAt(db, routineId, [
      { day: 20, placeId: bluefit.id },
      { day: 22, placeId: null },
    ]);
    ownList(db, routineId, bluefit.id, 1, ['Leg press 45°']);
    const { result } = await renderDraft(db, routineId);
    expect(result.current.review?.place).toBeNull();
    expect(result.current.review?.variationIndex).toBe(1);
    expect(shown(result)).toEqual(['Agachamento livre']);
  });

  it('switches to the list of the place chosen, starting the list over', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const bluefit = createPlace(db, 'Bluefit Savassi');
    ownList(db, routineId, bluefit.id, 0, BLUEFIT_A1);
    const { result } = await renderDraft(db, routineId);
    await act(async () => result.current.remove(result.current.review?.list[1]?.key ?? ''));
    await act(async () => result.current.selectPlace(bluefit));
    expect(result.current.review?.place).toEqual(bluefit);
    expect(shown(result)).toEqual(BLUEFIT_A1);
  });

  it('goes back to the routine\'s list when "Sem local" is chosen from a place with its own', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const bluefit = createPlace(db, 'Bluefit Savassi');
    ownList(db, routineId, bluefit.id, 0, BLUEFIT_A1);
    const { result } = await renderDraft(db, routineId);
    await act(async () => result.current.selectPlace(bluefit));
    await act(async () => result.current.selectPlace(null));
    expect(shown(result)).toEqual(ROUTINE_A1);
  });

  it('keeps the variation and its turn whatever the place', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const bluefit = createPlace(db, 'Bluefit Savassi');
    workoutsAt(db, routineId, [{ day: 20, placeId: null }]);
    ownList(db, routineId, bluefit.id, 1, ['Leg press 45°']);
    const { result } = await renderDraft(db, routineId);
    const { variationIndex, nextIndex } = result.current.review ?? {};
    await act(async () => result.current.selectPlace(bluefit));
    expect(result.current.review?.variationIndex).toBe(variationIndex);
    expect(result.current.review?.nextIndex).toBe(nextIndex);
    expect(shown(result)).toEqual(['Leg press 45°']);
  });

  it('opens another variation of the routine at the place chosen', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const bluefit = createPlace(db, 'Bluefit Savassi');
    ownList(db, routineId, bluefit.id, 1, ['Leg press 45°']);
    const { result } = await renderDraft(db, routineId);
    await act(async () => result.current.selectPlace(bluefit));
    await act(async () => result.current.selectVariation(1));
    expect(shown(result)).toEqual(['Leg press 45°']);
    const otherId = saveTestRoutine(db, { name: 'Ficha B' });
    ownList(db, otherId, bluefit.id, 0, ['Agachamento livre']);
    await act(async () => result.current.selectRoutine(otherId));
    expect(shown(result)).toEqual(['Agachamento livre']);
  });
});

describe('useReviewDraft groups (today only)', () => {
  function grouped(db: Db) {
    const draft = routineDraft(db);
    const variation = draft.variations[0]!;
    return saveTestRoutine(db, {
      ...draft,
      variations: [
        {
          ...variation,
          exercises: variation.exercises.map((exercise, index) =>
            index === 1 || index === 2
              ? { ...exercise, group: { key: 1, kind: 'bi_set' as const } }
              : exercise,
          ),
        },
        ...draft.variations.slice(1),
      ],
    });
  }

  it("opens with the routine's groups and gives them to the workout", async () => {
    const db = seededDb();
    const routineId = grouped(db);
    const { result } = await renderDraft(db, routineId);
    const list = result.current.review!.list;
    expect(list.map((item) => item.group?.kind ?? null)).toEqual([null, 'bi_set', 'bi_set', null]);
    const input = toStartInput(routineId, 0, list, null);
    expect(input.exercises.map((item) => item.group?.key ?? null)).toEqual([null, 1, 1, null]);
  });

  it('joins, renames and separates without writing the routine', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const { result } = await renderDraft(db, routineId);
    await act(async () => result.current.joinExercises([0, 3], 'superset'));
    expect(result.current.review!.list.map((item) => item.exerciseName)).toEqual([
      'Leg press 45°',
      'Rosca direta com barra',
      'Remada curvada com barra',
      'Puxada alta pela frente',
    ]);
    expect(result.current.review!.list[1]?.group).toEqual({ key: 1, kind: 'superset' });
    await act(async () => result.current.setGroupKind(1, 'bi_set'));
    expect(result.current.review!.list[0]?.group?.kind).toBe('bi_set');
    await act(async () => result.current.separateGroup(1));
    expect(result.current.review!.list.every((item) => (item.group ?? null) === null)).toBe(true);
    // The routine is untouched: a new review opens with no group.
    const again = await renderDraft(db, routineId);
    expect(again.result.current.review!.list.every((item) => (item.group ?? null) === null)).toBe(
      true,
    );
  });

  it('keeps a swapped member in its group, and dissolves a group of two when one is removed', async () => {
    const db = seededDb();
    const routineId = grouped(db);
    const { result } = await renderDraft(db, routineId);
    const [, first, second] = result.current.review!.list;
    await act(async () => result.current.replace(first!.key, exerciseId(db, 'Voador')));
    expect(result.current.review!.list[1]).toMatchObject({
      exerciseName: 'Voador',
      group: { key: 1, kind: 'bi_set' },
    });
    await act(async () => result.current.remove(second!.key));
    expect(result.current.review!.list.every((item) => (item.group ?? null) === null)).toBe(true);
  });

  it('moves a group whole', async () => {
    const db = seededDb();
    const routineId = grouped(db);
    const { result } = await renderDraft(db, routineId);
    await act(async () => result.current.moveGroup(1, 0));
    expect(result.current.review!.list.map((item) => item.exerciseName)).toEqual([
      'Remada curvada com barra',
      'Puxada alta pela frente',
      'Leg press 45°',
      'Rosca direta com barra',
    ]);
  });
});
