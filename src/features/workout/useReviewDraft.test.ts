import { exerciseId, routineDraft, seededDb } from '@/testing/routineFixtures';

import {
  addToReview,
  moveInReview,
  removeFromReview,
  replaceInReview,
  reviewExercises,
  toStartInput,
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
    expect(toStartInput('r', 0, replaced).exercises.at(-1)?.originalExerciseId).toBeNull();
    expect(toStartInput('r', 0, twice).exercises[0]?.originalExerciseId).toBe(first?.exerciseId);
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

    const input = toStartInput('routine-1', 0, list);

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
