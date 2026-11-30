import {
  countSets,
  describeSets,
  routineGroups,
  validateRoutine,
} from '@/domain/routines/validate';
import type { RoutineDraft, RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';

const warmup: SetDraft = { kind: 'warmup', loadGrams: 20000, reps: 12 };
const work: SetDraft = { kind: 'work', loadGrams: 80000, reps: 10 };

function exercise(
  name: string,
  groupName: string,
  sets: SetDraft[] = [work],
): RoutineExerciseDraft {
  return { exerciseId: `id-${name}`, exerciseName: name, groupName, sets };
}

function validDraft(): RoutineDraft {
  return {
    name: 'Ficha A',
    restSeconds: 90,
    recurrence: { type: 'rest_days', restDays: 3 },
    startDate: '2026-11-30',
    variations: [
      { exercises: [exercise('Leg press', 'Pernas', [warmup, work, work])] },
      { exercises: [exercise('Remada curvada', 'Costas')] },
    ],
  };
}

describe('countSets', () => {
  it('counts warmup and work sets', () => {
    expect(countSets([warmup, work, work, work])).toEqual({ warmup: 1, work: 3 });
    expect(countSets([])).toEqual({ warmup: 0, work: 0 });
  });
});

describe('describeSets', () => {
  it('describes warmup and work sets', () => {
    expect(describeSets([warmup, work, work, work])).toBe('1 aquec. + 3 trab.');
  });

  it('omits the warmup part when there are none', () => {
    expect(describeSets([work, work, work])).toBe('3 trab.');
  });

  it('omits the work part when there are none', () => {
    expect(describeSets([warmup, warmup])).toBe('2 aquec.');
  });

  it('returns an empty string without sets', () => {
    expect(describeSets([])).toBe('');
  });
});

describe('routineGroups', () => {
  it('lists group names without repeats, in order of appearance', () => {
    const draft = validDraft();
    draft.variations = [
      {
        exercises: [
          exercise('Supino', 'Peito'),
          exercise('Crucifixo', 'Peito'),
          exercise('Tríceps', 'Braços'),
        ],
      },
      { exercises: [exercise('Rosca', 'Braços'), exercise('Remada', 'Costas')] },
    ];
    expect(routineGroups(draft)).toEqual(['Peito', 'Braços', 'Costas']);
  });

  it('returns an empty list without exercises', () => {
    expect(routineGroups({ ...validDraft(), variations: [] })).toEqual([]);
  });
});

describe('validateRoutine', () => {
  it('accepts a valid routine', () => {
    expect(validateRoutine(validDraft())).toEqual([]);
  });

  it('rejects an empty name', () => {
    expect(validateRoutine({ ...validDraft(), name: '' })).toEqual([
      { field: 'name', message: 'Informe o nome da ficha.' },
    ]);
  });

  it('rejects a name with only whitespace', () => {
    expect(validateRoutine({ ...validDraft(), name: '   ' })).toEqual([
      { field: 'name', message: 'Informe o nome da ficha.' },
    ]);
  });

  it('rejects a routine without variations', () => {
    expect(validateRoutine({ ...validDraft(), variations: [] })).toEqual([
      { field: 'variations', message: 'A ficha precisa de pelo menos uma variação.' },
    ]);
  });

  it('rejects a variation without exercises', () => {
    const draft = validDraft();
    draft.variations[1] = { exercises: [] };
    expect(validateRoutine(draft)).toEqual([
      { field: 'variations', message: 'A variação A2 está sem exercícios.' },
    ]);
  });

  it('rejects an exercise without sets', () => {
    const draft = validDraft();
    draft.variations[0] = { exercises: [exercise('Leg press', 'Pernas', [])] };
    expect(validateRoutine(draft)).toEqual([
      { field: 'variations', message: 'Leg press, na variação A1, está sem séries.' },
    ]);
  });

  it('rejects fixed weekdays without any day', () => {
    expect(
      validateRoutine({ ...validDraft(), recurrence: { type: 'weekdays', weekdays: [] } }),
    ).toEqual([{ field: 'recurrence', message: 'Marque pelo menos um dia da semana.' }]);
  });

  it('rejects rest days above 30', () => {
    expect(
      validateRoutine({ ...validDraft(), recurrence: { type: 'rest_days', restDays: 31 } }),
    ).toEqual([{ field: 'recurrence', message: 'O descanso deve ficar entre 0 e 30 dias.' }]);
  });

  it('rejects negative rest days', () => {
    expect(
      validateRoutine({ ...validDraft(), recurrence: { type: 'rest_days', restDays: -1 } }),
    ).toEqual([{ field: 'recurrence', message: 'O descanso deve ficar entre 0 e 30 dias.' }]);
  });

  it('accepts the rest days limits 0 and 30', () => {
    expect(
      validateRoutine({ ...validDraft(), recurrence: { type: 'rest_days', restDays: 0 } }),
    ).toEqual([]);
    expect(
      validateRoutine({ ...validDraft(), recurrence: { type: 'rest_days', restDays: 30 } }),
    ).toEqual([]);
  });

  it('labels variations with the routine name', () => {
    const draft = validDraft();
    draft.name = 'Peito e ombro';
    draft.variations[1] = { exercises: [] };
    expect(validateRoutine(draft)).toEqual([
      { field: 'variations', message: 'A variação Peito e ombro 2 está sem exercícios.' },
    ]);
  });
});
