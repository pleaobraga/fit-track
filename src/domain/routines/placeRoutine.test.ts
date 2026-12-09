import type { LoadType } from '@/domain/loadType';
import type { RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';
import type { WorkoutExercise, WorkoutSet } from '@/domain/workouts/types';

import {
  changeRows,
  changesSentence,
  hasAnyChange,
  hasListChange,
  listAfterWorkout,
  listChanges,
  placeNotice,
  sameExerciseList,
  variationMoves,
  type ListChanges,
  type ListItem,
} from './placeRoutine';

const warmupSet: SetDraft = { kind: 'warmup', loadGrams: 20_000, reps: 12, seconds: null };
const workSet: SetDraft = { kind: 'work', loadGrams: 80_000, reps: 10, seconds: null };

function item(name: string, sets?: SetDraft[]): ListItem {
  return sets === undefined
    ? { exerciseId: name, exerciseName: name }
    : { exerciseId: name, exerciseName: name, sets };
}

function names(prefix: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => `${prefix}${index + 1}`);
}

function changesOf(shape: {
  swapped?: number;
  removed?: number;
  added?: number;
  reordered?: boolean;
  setsChanged?: number;
}): ListChanges {
  return {
    swapped: names('S', shape.swapped ?? 0).map((name) => ({ from: name, to: `${name}'` })),
    removed: names('R', shape.removed ?? 0),
    added: names('N', shape.added ?? 0),
    reordered: shape.reordered ?? false,
    setsChanged: shape.setsChanged ?? 0,
  };
}

const frame19Base = [
  'Supino articulado',
  'Crucifixo na máquina',
  'Desenvolvimento',
  'Elevação lateral',
  'Tríceps na polia',
].map((name) => item(name));
const frame19Done = [
  'Supino na máquina convergente',
  'Desenvolvimento',
  'Elevação lateral',
  'Tríceps na polia',
].map((name) => item(name));

const none: ListChanges = { swapped: [], removed: [], added: [], reordered: false, setsChanged: 0 };

describe('listChanges', () => {
  it('finds the swap and the removal of frames 18 and 19', () => {
    expect(listChanges(frame19Base, frame19Done)).toEqual({
      swapped: [{ from: 'Supino articulado', to: 'Supino na máquina convergente' }],
      removed: ['Crucifixo na máquina'],
      added: [],
      reordered: false,
      setsChanged: 0,
    });
  });

  it('finds no change in the same list', () => {
    const changes = listChanges(frame19Base, frame19Base);
    expect(changes).toEqual(none);
    expect(hasAnyChange(changes)).toBe(false);
    expect(hasListChange(changes)).toBe(false);
  });

  it('finds a new order of the same exercises', () => {
    const changes = listChanges(
      [item('A'), item('B'), item('C')],
      [item('A'), item('C'), item('B')],
    );
    expect(changes).toEqual({ ...none, reordered: true });
    expect(hasListChange(changes)).toBe(true);
  });

  it('finds an added exercise', () => {
    expect(listChanges([item('A'), item('B')], [item('A'), item('B'), item('Y')])).toEqual({
      ...none,
      added: ['Y'],
    });
  });

  it('counts the same exercise twice as two', () => {
    expect(listChanges([item('A'), item('A'), item('B')], [item('A'), item('B')])).toEqual({
      ...none,
      removed: ['A'],
    });
  });

  it('pairs the removed and the added in order as swaps and leaves the rest', () => {
    expect(
      listChanges([item('A'), item('B'), item('C')], [item('X'), item('C'), item('Y'), item('Z')]),
    ).toEqual({
      ...none,
      swapped: [
        { from: 'A', to: 'X' },
        { from: 'B', to: 'Y' },
      ],
      added: ['Z'],
    });
  });

  describe('with the swaps the workout recorded (point 1, 08/12/2026)', () => {
    const swappedFrom = (name: string, original: string): ListItem => ({
      ...item(name),
      originalExerciseId: original,
    });
    const recorded = { recordedSwaps: true };

    it('calls a removal and an addition with no swap recorded a removal and an addition', () => {
      const changes = listChanges([item('A'), item('B')], [item('A'), item('X')], recorded);
      expect(changes).toEqual({ ...none, removed: ['B'], added: ['X'] });
      expect(changeRows(changes)).toEqual([
        { kind: 'removed', name: 'B' },
        { kind: 'added', name: 'X' },
      ]);
    });

    it('calls a recorded swap a swap', () => {
      expect(
        listChanges([item('A'), item('B')], [item('A'), swappedFrom('X', 'B')], recorded),
      ).toEqual({ ...none, swapped: [{ from: 'B', to: 'X' }] });
    });

    it('counts six removals and eight additions with no swap as such (the audit case)', () => {
      const base = ['A', 'B', 'C', 'D', 'E', 'F', 'K'].map((name) => item(name));
      const done = ['K', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'].map((name) => item(name));
      const changes = listChanges(base, done, recorded);
      expect(changes.swapped).toEqual([]);
      expect(changes.removed).toHaveLength(6);
      expect(changes.added).toHaveLength(8);
      expect(changesSentence(changes)).toBe(
        'Neste treino você tirou 6 exercícios e acrescentou 8.',
      );
    });

    it('does not call a swap one whose original is no longer in the list it started from', () => {
      expect(listChanges([item('A')], [item('A'), swappedFrom('X', 'B')], recorded)).toEqual({
        ...none,
        added: ['X'],
      });
    });

    it('pairs one original with one swap only', () => {
      expect(
        listChanges([item('B')], [swappedFrom('X', 'B'), swappedFrom('Y', 'B')], recorded),
      ).toEqual({ ...none, swapped: [{ from: 'B', to: 'X' }], added: ['Y'] });
    });
  });

  it('counts different planned sets only when both sides have them', () => {
    const changed = listChanges(
      [item('A', [workSet])],
      [item('A', [{ ...workSet, loadGrams: 70_000 }])],
    );
    expect(changed.setsChanged).toBe(1);
    expect(hasListChange(changed)).toBe(false);
    expect(hasAnyChange(changed)).toBe(true);
    expect(listChanges([item('A', [workSet])], [item('A')]).setsChanged).toBe(0);
  });

  it('takes a missing time as no time', () => {
    const { seconds: _, ...withoutSeconds } = workSet;
    expect(listChanges([item('A', [workSet])], [item('A', [withoutSeconds])]).setsChanged).toBe(0);
  });
});

describe('changesSentence', () => {
  it.each([
    [{ swapped: 1, removed: 1 }, 'Neste treino você trocou 1 exercício e tirou 1.'],
    [{ added: 2 }, 'Neste treino você acrescentou 2 exercícios.'],
    [{ removed: 1, reordered: true }, 'Neste treino você tirou 1 exercício e mudou a ordem.'],
    [
      { swapped: 2, removed: 1, added: 1 },
      'Neste treino você trocou 2 exercícios, tirou 1 e acrescentou 1.',
    ],
    [{ reordered: true }, 'Neste treino você mudou a ordem dos exercícios.'],
  ] as const)('says %j as %s', (shape, text) => {
    expect(changesSentence(changesOf(shape))).toBe(text);
  });

  it('leaves the planned sets out', () => {
    expect(changesSentence(changesOf({ added: 1, setsChanged: 3 }))).toBe(
      'Neste treino você acrescentou 1 exercício.',
    );
  });
});

describe('placeNotice', () => {
  it('says the swap and the removal of frame 18', () => {
    expect(placeNotice(changesOf({ swapped: 1, removed: 1 }))).toEqual({
      lead: 'Diferente do padrão',
      rest: ' neste local: 1 exercício trocado, 1 tirado.',
    });
  });

  it('says the order and the planned sets last', () => {
    expect(placeNotice(changesOf({ removed: 2, reordered: true, setsChanged: 1 })).rest).toBe(
      ' neste local: 2 exercícios tirados, ordem mudada, séries mudadas em 1 exercício.',
    );
    expect(placeNotice(changesOf({ added: 1, setsChanged: 2 })).rest).toBe(
      ' neste local: 1 exercício acrescentado, séries mudadas em 2 exercícios.',
    );
  });

  it('says what was done with a group (mockup 249 · Tela 4)', () => {
    const giant = { kind: 'giant_set' as const, names: ['a', 'b', 'c', 'd'] };
    const bi = { kind: 'bi_set' as const, names: ['e', 'f'] };
    expect(placeNotice({ ...changesOf({}), separated: [giant] }).rest).toBe(
      ' neste local: série gigante separada.',
    );
    expect(placeNotice({ ...changesOf({}), joined: [bi] }).rest).toBe(
      ' neste local: bi-set a mais.',
    );
    expect(
      placeNotice({ ...changesOf({ removed: 1, reordered: true }), separated: [giant, bi] }).rest,
    ).toBe(' neste local: 1 exercício tirado, 2 grupos separados, ordem mudada.');
    expect(placeNotice({ ...changesOf({}), joined: [giant, bi] }).rest).toBe(
      ' neste local: 2 grupos a mais.',
    );
    expect(
      placeNotice({
        ...changesOf({}),
        joined: [{ kind: 'pre_exhaustion', names: ['a', 'b'] }],
        separated: [{ kind: 'circuit', names: ['c', 'd', 'e'] }],
      }).rest,
    ).toBe(' neste local: circuito separado, pré-exaustão a mais.');
  });

  it('does not say "ordem mudada" for a group separated in the same order (audit B4)', () => {
    const group = { key: 1, kind: 'giant_set' as const };
    const base: ListItem[] = ['a', 'b', 'c', 'd', 'e', 'f'].map((name) => ({
      ...item(name),
      group,
    }));
    const current: ListItem[] = ['a', 'b', 'c', 'd', 'e', 'f'].map((name) => item(name));
    expect(placeNotice(listChanges(base, current, { groups: true })).rest).toBe(
      ' neste local: série gigante separada.',
    );
  });

  it('says a list of its own equal to the routine for now', () => {
    expect(placeNotice(changesOf({}))).toEqual({
      lead: 'Ficha própria',
      rest: ' neste local, igual à ficha padrão por enquanto.',
    });
  });
});

describe('changeRows', () => {
  it('lists the swap and then the removal of frame 19, with no titles', () => {
    expect(changeRows(listChanges(frame19Base, frame19Done))).toEqual([
      { kind: 'swap', from: 'Supino articulado', to: 'Supino na máquina convergente' },
      { kind: 'removed', name: 'Crucifixo na máquina' },
    ]);
  });

  it('adds a row for an added exercise and one for the order', () => {
    expect(changeRows(changesOf({ swapped: 1, removed: 1, added: 1, reordered: true }))).toEqual([
      { kind: 'swap', from: 'S1', to: "S1'" },
      { kind: 'removed', name: 'R1' },
      { kind: 'added', name: 'N1' },
      { kind: 'order' },
    ]);
  });
});

function draft(name: string, sets: SetDraft[] = [warmupSet, workSet]): RoutineExerciseDraft {
  return { exerciseId: name, exerciseName: name, groupName: 'Peito', sets };
}

describe('sameExerciseList', () => {
  it('tells the same list from one with another load, another set or another order', () => {
    const list = [draft('A'), draft('B')];
    expect(sameExerciseList(list, [draft('A'), draft('B')])).toBe(true);
    expect(
      sameExerciseList(list, [draft('A', [warmupSet, { ...workSet, loadGrams: 1 }]), draft('B')]),
    ).toBe(false);
    expect(sameExerciseList(list, [draft('A', [warmupSet, workSet, workSet]), draft('B')])).toBe(
      false,
    );
    expect(sameExerciseList(list, [draft('B'), draft('A')])).toBe(false);
    expect(sameExerciseList(list, [draft('A')])).toBe(false);
    expect(
      sameExerciseList(list, [draft('A', [warmupSet, { ...workSet, seconds: 30 }]), draft('B')]),
    ).toBe(false);
  });
});

let setCount = 0;
function workoutSet(overrides: Partial<WorkoutSet> = {}): WorkoutSet {
  setCount += 1;
  return {
    id: `set-${setCount}`,
    kind: 'work',
    measure: 'reps',
    planned: true,
    plannedLoadGrams: 50_000,
    plannedReps: 12,
    plannedSeconds: null,
    loadGrams: null,
    reps: null,
    seconds: null,
    completedAt: null,
    loadType: 'total',
    ...overrides,
  };
}

function done(loadGrams: number, reps: number, overrides: Partial<WorkoutSet> = {}): WorkoutSet {
  return workoutSet({ loadGrams, reps, completedAt: 1, ...overrides });
}

function workoutExercise(
  name: string,
  sets: WorkoutSet[],
  overrides: Partial<WorkoutExercise> = {},
): WorkoutExercise {
  return {
    id: `we-${name}`,
    exerciseId: name,
    exerciseName: name,
    groupName: 'Ombros',
    originalExerciseName: null,
    defaultMeasure: 'reps',
    defaultLoadType: 'total' as LoadType,
    skipped: false,
    sets,
    ...overrides,
  };
}

describe('listAfterWorkout', () => {
  it('keeps the planned sets of the exercises already in the list, whatever was done', () => {
    const result = listAfterWorkout(
      [draft('A')],
      [workoutExercise('A', [done(70_000, 8), done(70_000, 8), done(70_000, 8)])],
    );
    expect(result).toEqual([draft('A')]);
  });

  it('gives a new exercise its done sets as planned sets, in the order of the workout', () => {
    const result = listAfterWorkout(
      [draft('A'), draft('B')],
      [
        workoutExercise('X', [
          done(10_000, 15, { kind: 'warmup' }),
          workoutSet(),
          done(30_000, 10),
        ]),
        workoutExercise('B', []),
      ],
    );
    expect(result).toEqual([
      {
        exerciseId: 'X',
        exerciseName: 'X',
        groupName: 'Ombros',
        measure: 'reps',
        loadType: 'total',
        sets: [
          { kind: 'warmup', loadGrams: 10_000, reps: 15, seconds: null },
          { kind: 'work', loadGrams: 30_000, reps: 10, seconds: null },
        ],
      },
      draft('B'),
    ]);
  });

  it("writes a new exercise's done load in the exercise's load type", () => {
    const [result] = listAfterWorkout(
      [],
      [
        workoutExercise(
          'X',
          [done(20_000, 10, { loadType: 'per_side' }), done(0, 5, { loadGrams: null })],
          {
            defaultLoadType: 'total',
          },
        ),
      ],
    );
    expect(result?.sets).toEqual([
      { kind: 'work', loadGrams: 40_000, reps: 10, seconds: null },
      { kind: 'work', loadGrams: null, reps: 5, seconds: null },
    ]);
  });

  it('gives a new exercise with no done set its sets as planned', () => {
    const [result] = listAfterWorkout(
      [],
      [workoutExercise('X', [workoutSet({ loadType: 'per_side' })], { defaultLoadType: 'total' })],
    );
    expect(result?.sets).toEqual([{ kind: 'work', loadGrams: 50_000, reps: 12, seconds: null }]);
  });

  it('keeps a skipped exercise of the list where it stands', () => {
    const result = listAfterWorkout(
      [draft('A'), draft('B'), draft('C')],
      [
        workoutExercise('A', [done(1, 1)]),
        workoutExercise('B', [], { skipped: true }),
        workoutExercise('C', [done(1, 1)]),
      ],
    );
    expect(result).toEqual([draft('A'), draft('B'), draft('C')]);
  });
});

describe('variationMoves', () => {
  it.each([
    [[0, 1, 2], 3, { moves: [], dropped: [] }],
    [
      [1, 2],
      3,
      {
        moves: [
          { from: 1, to: 0 },
          { from: 2, to: 1 },
        ],
        dropped: [0],
      },
    ],
    [[0, null, 1], 2, { moves: [{ from: 1, to: 2 }], dropped: [] }],
    [[0], 2, { moves: [], dropped: [1] }],
  ] as const)('moves %j of %i stored variations as %j', (origins, count, expected) => {
    expect(variationMoves(origins, count)).toEqual(expected);
  });
});
