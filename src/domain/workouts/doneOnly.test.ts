import { NOTHING_DONE_TEXT, notDoneReasonText, notDoneTitle, splitDone } from './doneOnly';
import type { SetKind, WorkoutExercise, WorkoutSet } from './types';

let nextId = 0;

function set(kind: SetKind, done: boolean): WorkoutSet {
  nextId += 1;
  return {
    id: `set-${nextId}`,
    kind,
    measure: 'reps',
    planned: true,
    plannedLoadGrams: 40000,
    plannedReps: 10,
    plannedSeconds: null,
    loadGrams: done ? 40000 : null,
    reps: done ? 10 : null,
    seconds: null,
    completedAt: done ? 1000 + nextId : null,
    loadType: 'total',
  };
}

/** An exercise whose sets come as 'W'/'w' (warm-up done/pending) and 'T'/'t' (work done/pending). */
function exercise(name: string, sets: string, skipped = false): WorkoutExercise {
  return {
    id: `we-${name}`,
    exerciseId: `ex-${name}`,
    exerciseName: name,
    groupName: 'Costas',
    originalExerciseName: null,
    defaultMeasure: 'reps',
    defaultLoadType: 'total',
    skipped,
    sets: [...sets].map((code) => set(code.toLowerCase() === 'w' ? 'warmup' : 'work', code < 'a')),
  };
}

describe('splitDone', () => {
  it('keeps the done sets of each done exercise, warm-ups included, with its position in the whole workout', () => {
    const exercises = [
      exercise('Leg press', 'WTt'),
      exercise('Remada', 'tt'),
      exercise('Puxada', 'T'),
    ];

    const { done, notDone } = splitDone(exercises);

    expect(done.map((item) => item.position)).toEqual([0, 2]);
    const legPress = done[0]?.exercise;
    expect(legPress?.exerciseName).toBe('Leg press');
    expect(legPress?.sets.map((s) => s.kind)).toEqual(['warmup', 'work']);
    expect(legPress?.sets.every((s) => s.completedAt !== null)).toBe(true);
    expect(done[1]?.exercise.sets).toHaveLength(1);
    expect(notDone.map((item) => item.exercise.exerciseName)).toEqual(['Remada']);
  });

  it('does not change the exercises it receives', () => {
    const exercises = [exercise('Leg press', 'WTt', true)];

    splitDone(exercises);

    expect(exercises[0]?.sets).toHaveLength(3);
    expect(exercises[0]?.skipped).toBe(true);
  });

  it('sends an exercise with only the warm-up done to the not-done list as warmup_only', () => {
    const { done, notDone } = splitDone([exercise('Rosca', 'Wtt')]);

    expect(done).toEqual([]);
    expect(notDone).toHaveLength(1);
    expect(notDone[0]?.reason).toBe('warmup_only');
    expect(notDone[0]?.position).toBe(0);
  });

  it('gives the reasons in list order: skipped, warm-up only, nothing done', () => {
    const { done, notDone } = splitDone([
      exercise('Leg press', 'T'),
      exercise('Remada', 'tt', true),
      exercise('Puxada', 'T'),
      exercise('Rosca', 'Wt'),
      exercise('Supino', 'tt'),
      exercise('Crucifixo', 'Wt', true),
    ]);

    expect(done.map((item) => item.position)).toEqual([0, 2]);
    expect(notDone.map((item) => [item.position, item.reason])).toEqual([
      [1, 'skipped'],
      [3, 'warmup_only'],
      [4, 'not_done'],
      [5, 'skipped'],
    ]);
  });

  it('shows a skipped exercise that has a done work set with its done sets, not as skipped', () => {
    const { done, notDone } = splitDone([exercise('Remada', 'WTt', true)]);

    expect(notDone).toEqual([]);
    expect(done).toHaveLength(1);
    expect(done[0]?.exercise.skipped).toBe(false);
    expect(done[0]?.exercise.sets.map((s) => s.kind)).toEqual(['warmup', 'work']);
  });

  it('sends an exercise with no work set to the done list once a set is done, with its done sets', () => {
    const { done, notDone } = splitDone([exercise('Esteira', 'WwW')]);

    expect(notDone).toEqual([]);
    expect(done).toHaveLength(1);
    expect(done[0]?.exercise.sets.map((s) => [s.kind, s.completedAt !== null])).toEqual([
      ['warmup', true],
      ['warmup', true],
    ]);
    expect(done[0]?.position).toBe(0);
  });

  it('gives "not_done", never "warmup_only", to an exercise with no work set and nothing done', () => {
    const { done, notDone } = splitDone([exercise('Esteira', 'ww'), exercise('Bike', 'ww', true)]);

    expect(done).toEqual([]);
    expect(notDone.map((item) => item.reason)).toEqual(['not_done', 'skipped']);
  });

  it('leaves the done list empty for a workout with nothing done', () => {
    const { done, notDone } = splitDone([exercise('Remada', 'tt'), exercise('Rosca', 'Wt')]);

    expect(done).toEqual([]);
    expect(notDone).toHaveLength(2);
  });
});

describe('texts', () => {
  it('counts the not-done exercises in the singular and the plural', () => {
    expect(notDoneTitle(1)).toBe('1 exercício não feito');
    expect(notDoneTitle(2)).toBe('2 exercícios não feitos');
  });

  it('says why each exercise is not done', () => {
    expect(notDoneReasonText('skipped')).toBe('pulado');
    expect(notDoneReasonText('warmup_only')).toBe('só aquecimento');
    expect(notDoneReasonText('not_done')).toBe('não feito');
  });

  it('has the text of a workout with nothing done', () => {
    expect(NOTHING_DONE_TEXT).toBe('Nenhum exercício feito.');
  });
});
