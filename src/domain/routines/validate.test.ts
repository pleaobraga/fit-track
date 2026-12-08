import {
  countSets,
  describeSets,
  routineGroups,
  validateExerciseList,
  validateRoutine,
  variationNameField,
  variationNameIndex,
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

  it('refuses a planned time out of the limits', () => {
    for (const seconds of [0, -5, 6000]) {
      const draft = validDraft();
      draft.variations[0] = {
        exercises: [exercise('Prancha', 'Abdômen', [{ ...work, reps: null, seconds }])],
      };
      expect(validateRoutine(draft)).toEqual([
        {
          field: 'variations',
          message: 'Prancha, na variação A1, tem um tempo previsto fora do limite.',
        },
      ]);
    }
  });

  it('says it once for an exercise with several timed sets out of the limits', () => {
    const draft = validDraft();
    const bad: SetDraft = { ...work, reps: null, seconds: 6000 };
    draft.variations[0] = { exercises: [exercise('Prancha', 'Abdômen', [bad, bad])] };
    expect(validateRoutine(draft)).toHaveLength(1);
  });

  it('accepts a planned time at the limits, or none', () => {
    const draft = validDraft();
    draft.variations[0] = {
      exercises: [
        exercise('Prancha', 'Abdômen', [
          { ...work, reps: null, seconds: 1 },
          { ...work, reps: null, seconds: 5999 },
          { ...work, reps: null, seconds: null },
          work,
        ]),
      ],
    };
    expect(validateRoutine(draft)).toEqual([]);
  });

  it('accepts a timed exercise whose sets plan no time', () => {
    const draft = validDraft();
    const plank: RoutineExerciseDraft = {
      ...exercise('Prancha', 'Abdômen', [
        { kind: 'work', loadGrams: null, reps: null, seconds: null },
        { kind: 'work', loadGrams: 0, reps: null },
      ]),
      measure: 'time',
    };
    draft.variations[0] = { exercises: [plank] };
    expect(validateRoutine(draft)).toEqual([]);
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
      { field: 'variations', message: 'A variação 2 está sem exercícios.' },
    ]);
  });
});

describe('variation name field', () => {
  it('names the field after the variation index and reads the index back', () => {
    expect(variationNameField(1)).toBe('variationName:1');
    expect(variationNameIndex('variationName:1')).toBe(1);
    expect(variationNameIndex('variationName:12')).toBe(12);
  });

  it('gives no index for other fields', () => {
    expect(variationNameIndex('name')).toBeNull();
    expect(variationNameIndex('variations')).toBeNull();
    expect(variationNameIndex('variationName:')).toBeNull();
    expect(variationNameIndex('variationName:x')).toBeNull();
  });
});

describe('validateRoutine variation names', () => {
  function named(...names: (string | null | undefined)[]): RoutineDraft {
    const draft = validDraft();
    draft.variations = draft.variations.map((variation, index) => ({
      ...variation,
      name: names[index],
    }));
    return draft;
  }

  it('accepts variations with and without a name', () => {
    expect(validateRoutine(named('Foco peito', null))).toEqual([]);
    expect(validateRoutine(named(undefined, 'Foco costas'))).toEqual([]);
  });

  it('asks for a name when the field was emptied', () => {
    expect(validateRoutine(named(null, ''))).toEqual([
      { field: 'variationName:1', message: 'Dê um nome a esta variação.' },
    ]);
  });

  it('accepts a name of exactly 20 characters', () => {
    expect(validateRoutine(named('x'.repeat(20), null))).toEqual([]);
  });

  it('refuses a name longer than 20 characters', () => {
    expect(validateRoutine(named('x'.repeat(21), null))).toEqual([
      { field: 'variationName:0', message: 'Use até 20 caracteres.' },
    ]);
  });

  it('refuses a name already used in the routine, ignoring case and accents', () => {
    expect(validateRoutine(named('Foco Peito', 'foco péito'))).toEqual([
      {
        field: 'variationName:1',
        message: 'Já existe uma variação com este nome nesta ficha.',
      },
    ]);
  });

  it('refuses a name equal to the automatic label of another variation', () => {
    expect(validateRoutine(named('A2', null))).toEqual([
      {
        field: 'variationName:0',
        message: 'Já existe uma variação com este nome nesta ficha.',
      },
    ]);
  });

  it('flags the variation that has a typed name when the other is automatic and comes later', () => {
    expect(validateRoutine(named('a2', null))).toEqual([
      { field: 'variationName:0', message: 'Já existe uma variação com este nome nesta ficha.' },
    ]);
  });

  it('flags the variation that has a typed name when the other is automatic and comes first', () => {
    expect(validateRoutine(named(null, 'a1'))).toEqual([
      { field: 'variationName:1', message: 'Já existe uma variação com este nome nesta ficha.' },
    ]);
  });

  it('reports the name errors right after the routine name', () => {
    const draft = named('Foco peito', '');
    draft.name = '';
    draft.variations[0] = { name: 'Foco peito', exercises: [] };
    expect(validateRoutine(draft).map((error) => error.field)).toEqual([
      'name',
      'variationName:1',
      'variations',
    ]);
  });

  it('uses the custom name in the messages about the variation', () => {
    const draft = named('Foco peito', null);
    draft.variations[0] = { name: 'Foco peito', exercises: [] };
    expect(validateRoutine(draft)).toEqual([
      { field: 'variations', message: 'A variação Foco peito está sem exercícios.' },
    ]);
  });
});

describe('validateRoutine messages of a routine with a single variation', () => {
  function single(name: string | null, exercises: RoutineExerciseDraft[]): RoutineDraft {
    return { ...validDraft(), variations: [{ name, exercises }] };
  }

  it('does not name the only variation in its messages', () => {
    expect(validateRoutine(single(null, []))).toEqual([
      { field: 'variations', message: 'A ficha está sem exercícios.' },
    ]);
    expect(validateRoutine(single(null, [exercise('Leg press', 'Pernas', [])]))).toEqual([
      { field: 'variations', message: 'Leg press está sem séries.' },
    ]);
    const timed = exercise('Prancha', 'Abdômen', [{ ...work, reps: null, seconds: 6000 }]);
    expect(validateRoutine(single(null, [timed]))).toEqual([
      { field: 'variations', message: 'Prancha tem um tempo previsto fora do limite.' },
    ]);
  });

  it('does not name the only variation even when it has its own name', () => {
    expect(validateRoutine(single('Foco peito', []))).toEqual([
      { field: 'variations', message: 'A ficha está sem exercícios.' },
    ]);
  });

  it('keeps naming the variation when there are two', () => {
    const draft = validDraft();
    draft.variations = [{ exercises: [exercise('Leg press', 'Pernas', [])] }, { exercises: [] }];
    expect(validateRoutine(draft)).toEqual([
      { field: 'variations', message: 'Leg press, na variação A1, está sem séries.' },
      { field: 'variations', message: 'A variação A2 está sem exercícios.' },
    ]);
    draft.variations = [
      { exercises: [exercise('Prancha', 'Abdômen', [{ ...work, reps: null, seconds: 6000 }])] },
      { exercises: [exercise('Remada curvada', 'Costas')] },
    ];
    expect(validateRoutine(draft)).toEqual([
      {
        field: 'variations',
        message: 'Prancha, na variação A1, tem um tempo previsto fora do limite.',
      },
    ]);
  });
});

describe('validateExerciseList', () => {
  it('reports an empty list with or without the variation label', () => {
    expect(validateExerciseList([], null)).toEqual([
      { field: 'variations', message: 'A ficha está sem exercícios.' },
    ]);
    expect(validateExerciseList([], 'A1')).toEqual([
      { field: 'variations', message: 'A variação A1 está sem exercícios.' },
    ]);
  });

  it('reports an exercise without sets and a planned time out of the limits', () => {
    expect(
      validateExerciseList(
        [
          exercise('Leg press 45°', 'Pernas', []),
          exercise('Prancha', 'Abdômen', [
            { kind: 'work', loadGrams: null, reps: null, seconds: 0 },
          ]),
        ],
        null,
      ),
    ).toEqual([
      { field: 'variations', message: 'Leg press 45° está sem séries.' },
      { field: 'variations', message: 'Prancha tem um tempo previsto fora do limite.' },
    ]);
    expect(validateExerciseList([exercise('Leg press 45°', 'Pernas', [])], 'A2')).toEqual([
      { field: 'variations', message: 'Leg press 45°, na variação A2, está sem séries.' },
    ]);
  });

  it('finds nothing wrong in a good list', () => {
    expect(validateExerciseList([exercise('Leg press', 'Pernas')], null)).toEqual([]);
  });
});
