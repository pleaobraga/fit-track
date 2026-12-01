import { summarizeChanges } from '@/domain/routines/versioning';
import type { RoutineDraft, RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';

const warmup: SetDraft = { kind: 'warmup', loadGrams: 20000, reps: 12 };
const work: SetDraft = { kind: 'work', loadGrams: 80000, reps: 10 };

function exercise(
  id: string,
  name: string,
  sets: SetDraft[] = [work, work, work],
): RoutineExerciseDraft {
  return { exerciseId: id, exerciseName: name, groupName: 'Grupo', sets };
}

const legPress = exercise('leg', 'Leg press 45°', [warmup, work, work, work]);
const curvedRow = exercise('row', 'Remada curvada com barra');
const barbellCurl = exercise('curl', 'Rosca direta com barra');
const unilateralRow = exercise('urow', 'Remada unilateral com halter');

function makeDraft(
  variations: RoutineExerciseDraft[][],
  overrides: Partial<RoutineDraft> = {},
): RoutineDraft {
  return {
    name: 'Ficha A',
    restSeconds: 60,
    recurrence: { type: 'rest_days', restDays: 3 },
    startDate: '2026-11-30',
    variations: variations.map((exercises) => ({ exercises })),
    ...overrides,
  };
}

function base(): RoutineDraft {
  return makeDraft([[legPress], [curvedRow]]);
}

describe('summarizeChanges', () => {
  it('summarizes a new routine with the distinct exercise count', () => {
    const draft = makeDraft([
      [legPress, curvedRow],
      [curvedRow, barbellCurl],
    ]);
    expect(summarizeChanges(null, draft)).toEqual(['Ficha criada com 3 exercícios.']);
  });

  it('uses the singular for a new routine with one exercise', () => {
    expect(summarizeChanges(null, makeDraft([[legPress]]))).toEqual([
      'Ficha criada com 1 exercício.',
    ]);
  });

  it('returns nothing when nothing changed', () => {
    expect(summarizeChanges(base(), base())).toEqual([]);
  });

  it('ignores a change of the start date', () => {
    expect(summarizeChanges(base(), { ...base(), startDate: '2026-12-15' })).toEqual([]);
  });

  it('reports a name change', () => {
    expect(summarizeChanges(base(), { ...base(), name: 'Ficha A pesada' })).toEqual([
      'Nome passou de "Ficha A" para "Ficha A pesada".',
    ]);
  });

  it('reports a rest change', () => {
    expect(summarizeChanges(base(), { ...base(), restSeconds: 90 })).toEqual([
      'Descanso entre séries passou de 1 min para 1 min 30 s.',
    ]);
  });

  it('reports a rest that was set', () => {
    expect(
      summarizeChanges({ ...base(), restSeconds: null }, { ...base(), restSeconds: 90 }),
    ).toEqual(['Descanso entre séries definido em 1 min 30 s.']);
  });

  it('reports a rest that was removed', () => {
    expect(
      summarizeChanges({ ...base(), restSeconds: 90 }, { ...base(), restSeconds: null }),
    ).toEqual(['Descanso entre séries removido.']);
  });

  it('reports a recurrence change', () => {
    const next: RoutineDraft = { ...base(), recurrence: { type: 'weekdays', weekdays: [4] } };
    expect(summarizeChanges(base(), next)).toEqual([
      'Repetição passou de "a cada 4 dias" para "toda quinta".',
    ]);
  });

  it('does not report weekdays that only changed order', () => {
    const previous: RoutineDraft = {
      ...base(),
      recurrence: { type: 'weekdays', weekdays: [1, 3] },
    };
    const next: RoutineDraft = { ...base(), recurrence: { type: 'weekdays', weekdays: [3, 1] } };
    expect(summarizeChanges(previous, next)).toEqual([]);
  });

  it('reports an added variation', () => {
    const previous = makeDraft([[legPress]]);
    const next = makeDraft([[legPress], [curvedRow]]);
    expect(summarizeChanges(previous, next)).toEqual(['Variação A2 criada.']);
  });

  it('reports a removed variation with the label it had before', () => {
    const previous = makeDraft([[legPress], [curvedRow]]);
    const next = makeDraft([[legPress]]);
    expect(summarizeChanges(previous, next)).toEqual(['Variação A2 removida.']);
  });

  it('reports an added exercise', () => {
    const next = makeDraft([[legPress, barbellCurl], [curvedRow]]);
    expect(summarizeChanges(base(), next)).toEqual(['A1: entrou Rosca direta com barra.']);
  });

  it('reports a removed exercise', () => {
    const previous = makeDraft([[legPress, barbellCurl], [curvedRow]]);
    expect(summarizeChanges(previous, base())).toEqual(['A1: saiu Rosca direta com barra.']);
  });

  it('reports an exercise swapped at the same position', () => {
    const next = makeDraft([[legPress], [unilateralRow]]);
    expect(summarizeChanges(base(), next)).toEqual([
      'A2: Remada unilateral com halter no lugar de Remada curvada com barra.',
    ]);
  });

  it('reports a change in the number of work sets', () => {
    const more = { ...legPress, sets: [warmup, work, work, work, work] };
    expect(summarizeChanges(base(), makeDraft([[more], [curvedRow]]))).toEqual([
      'A1: Leg press 45° passou de 3 para 4 séries de trabalho.',
    ]);
  });

  it('reports a change in the number of warmup sets', () => {
    const more = { ...legPress, sets: [warmup, warmup, work, work, work] };
    expect(summarizeChanges(base(), makeDraft([[more], [curvedRow]]))).toEqual([
      'A1: Leg press 45° passou de 1 para 2 séries de aquecimento.',
    ]);
  });

  it('uses the singular when the new count of warmup sets is one', () => {
    const before = { ...legPress, sets: [work, work, work] };
    const after = { ...legPress, sets: [warmup, work, work, work] };
    expect(summarizeChanges(makeDraft([[before]]), makeDraft([[after]]))).toEqual([
      'A: Leg press 45° passou de 0 para 1 série de aquecimento.',
    ]);
  });

  it('uses the singular when the new count of work sets is one', () => {
    const fewer = { ...curvedRow, sets: [work] };
    const previous = makeDraft([[legPress], [{ ...curvedRow, sets: [work, work] }]]);
    expect(summarizeChanges(previous, makeDraft([[legPress], [fewer]]))).toEqual([
      'A2: Remada curvada com barra passou de 2 para 1 série de trabalho.',
    ]);
  });

  it('keeps the plural when the new count of sets is zero', () => {
    const none = { ...legPress, sets: [work, work, work] };
    expect(summarizeChanges(base(), makeDraft([[none], [curvedRow]]))).toEqual([
      'A1: Leg press 45° passou de 1 para 0 séries de aquecimento.',
    ]);
  });

  it('reports a change of the planned load', () => {
    const heavier = { ...curvedRow, sets: [work, work, { ...work, loadGrams: 85000 }] };
    expect(summarizeChanges(base(), makeDraft([[legPress], [heavier]]))).toEqual([
      'A2: previsão de Remada curvada com barra alterada.',
    ]);
  });

  it('reports a change of the planned reps', () => {
    const moreReps = { ...curvedRow, sets: [{ ...work, reps: 12 }, work, work] };
    expect(summarizeChanges(base(), makeDraft([[legPress], [moreReps]]))).toEqual([
      'A2: previsão de Remada curvada com barra alterada.',
    ]);
  });

  it('says the prediction changed when only the planned seconds changed', () => {
    const timed = { ...curvedRow, sets: [{ ...work, reps: null, seconds: 45 }, work, work] };
    const longer = { ...curvedRow, sets: [{ ...work, reps: null, seconds: 60 }, work, work] };
    expect(
      summarizeChanges(makeDraft([[legPress], [timed]]), makeDraft([[legPress], [longer]])),
    ).toEqual(['A2: previsão de Remada curvada com barra alterada.']);
  });

  it('does not see a change between an absent planned time and a null one', () => {
    const explicit = { ...curvedRow, sets: [{ ...work, seconds: null }, work, work] };
    expect(summarizeChanges(base(), makeDraft([[legPress], [explicit]]))).toEqual([]);
  });

  it('reports a reordering of the sets of an exercise as a prediction change', () => {
    const reordered = { ...legPress, sets: [work, warmup, work, work] };
    expect(summarizeChanges(base(), makeDraft([[reordered], [curvedRow]]))).toEqual([
      'A1: previsão de Leg press 45° alterada.',
    ]);
  });

  it('reports a change of the exercise order', () => {
    const previous = makeDraft([[legPress, barbellCurl], [curvedRow]]);
    const next = makeDraft([[barbellCurl, legPress], [curvedRow]]);
    expect(summarizeChanges(previous, next)).toEqual(['A1: ordem dos exercícios alterada.']);
  });

  it('does not report the order when an exercise is only added', () => {
    const previous = makeDraft([[legPress, barbellCurl], [curvedRow]]);
    const next = makeDraft([[unilateralRow, legPress, barbellCurl], [curvedRow]]);
    expect(summarizeChanges(previous, next)).toEqual(['A1: entrou Remada unilateral com halter.']);
  });

  it('lists several changes in order: name, rest, recurrence, then variations by position', () => {
    const previous = makeDraft([[legPress], [curvedRow]]);
    const more = { ...legPress, sets: [warmup, work, work, work, work] };
    const next = makeDraft([[more], [unilateralRow], [barbellCurl]], {
      name: 'Ficha B',
      restSeconds: 90,
      recurrence: { type: 'weekdays', weekdays: [4] },
    });
    expect(summarizeChanges(previous, next)).toEqual([
      'Nome passou de "Ficha A" para "Ficha B".',
      'Descanso entre séries passou de 1 min para 1 min 30 s.',
      'Repetição passou de "a cada 4 dias" para "toda quinta".',
      'B1: Leg press 45° passou de 3 para 4 séries de trabalho.',
      'B2: Remada unilateral com halter no lugar de Remada curvada com barra.',
      'Variação B3 criada.',
    ]);
  });

  it('orders the lines of a variation: entered, left, swapped, sets, prediction, order', () => {
    const deadlift = exercise('dead', 'Levantamento terra');
    const squat = exercise('squat', 'Agachamento livre');
    const previous = makeDraft([[legPress, curvedRow, barbellCurl, deadlift]]);
    const moreWork = { ...legPress, sets: [warmup, work, work, work, work] };
    const heavierCurl = { ...barbellCurl, sets: [{ ...work, loadGrams: 1000 }, work, work] };
    const next = makeDraft([[heavierCurl, moreWork, unilateralRow, squat]]);
    expect(summarizeChanges(previous, next)).toEqual([
      'A: entrou Remada unilateral com halter.',
      'A: saiu Remada curvada com barra.',
      'A: Agachamento livre no lugar de Levantamento terra.',
      'A: Leg press 45° passou de 3 para 4 séries de trabalho.',
      'A: previsão de Rosca direta com barra alterada.',
      'A: ordem dos exercícios alterada.',
    ]);
  });

  describe('variation names', () => {
    function withNames(...names: (string | null)[]): RoutineDraft {
      const draft = base();
      draft.variations = draft.variations.map((variation, index) => ({
        ...variation,
        name: names[index] ?? null,
      }));
      return draft;
    }

    it('says a variation was renamed, with the old and the new label', () => {
      expect(summarizeChanges(base(), withNames('Foco peito'))).toEqual([
        'Variação A1 passou a se chamar Foco peito.',
      ]);
      expect(summarizeChanges(withNames('Foco peito'), base())).toEqual([
        'Variação Foco peito passou a se chamar A1.',
      ]);
      expect(summarizeChanges(withNames('Foco peito'), withNames('Foco costas'))).toEqual([
        'Variação Foco peito passou a se chamar Foco costas.',
      ]);
    });

    it('puts the rename first and uses the new label in the other lines of the variation', () => {
      const next = withNames('Foco peito');
      next.variations[0] = {
        name: 'Foco peito',
        exercises: [{ ...legPress, sets: [warmup, work, work, work, work] }],
      };
      expect(summarizeChanges(base(), next)).toEqual([
        'Variação A1 passou a se chamar Foco peito.',
        'Foco peito: Leg press 45° passou de 3 para 4 séries de trabalho.',
      ]);
    });

    it('says nothing about names when only the routine name changed', () => {
      expect(summarizeChanges(base(), { ...base(), name: 'Ficha B' })).toEqual([
        'Nome passou de "Ficha A" para "Ficha B".',
      ]);
    });

    it('says nothing when the names are the same', () => {
      expect(summarizeChanges(withNames('Foco peito'), withNames('Foco peito'))).toEqual([]);
    });

    it('uses the custom name for a variation created or removed', () => {
      const withThird = withNames('Foco peito', 'Foco costas');
      withThird.variations.push({ name: 'Pernas', exercises: [legPress] });
      expect(summarizeChanges(withNames('Foco peito', 'Foco costas'), withThird)).toEqual([
        'Variação Pernas criada.',
      ]);
      expect(summarizeChanges(withThird, withNames('Foco peito', 'Foco costas'))).toEqual([
        'Variação Pernas removida.',
      ]);
    });
  });
});
