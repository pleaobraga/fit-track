import type { Measure } from '@/domain/measure';

import type { SetKind, WorkoutExercise, WorkoutSet } from './types';
import {
  describeSetCount,
  exerciseDoneLine,
  spokenExerciseDoneLine,
  hasAnyDoneSet,
  isDone,
  isExerciseDone,
  isWorkoutComplete,
  setLabel,
  setOrdinal,
} from './progress';

function kinds(...codes: string[]): { kind: SetKind }[] {
  return codes.map((code) => ({ kind: code === 'W' ? 'warmup' : 'work' }));
}

/** 'w' = pending work set, 'w+' = done work set; upper case = warm-up. */
function exercise(skipped: boolean, ...codes: string[]): WorkoutExercise {
  const sets: WorkoutSet[] = codes.map((code, index) => ({
    id: `set-${index}`,
    kind: code.startsWith('W') ? 'warmup' : 'work',
    measure: 'reps',
    planned: true,
    plannedLoadGrams: null,
    plannedReps: null,
    plannedSeconds: null,
    loadGrams: null,
    reps: null,
    seconds: null,
    completedAt: code.endsWith('+') ? 1000 + index : null,
    loadType: 'total',
  }));
  return {
    id: 'exercise',
    exerciseId: 'exercise-id',
    exerciseName: 'Exercício',
    groupName: 'Grupo',
    originalExerciseName: null,
    defaultMeasure: 'reps',
    defaultLoadType: 'total',
    skipped,
    sets,
  };
}

describe('isDone and hasAnyDoneSet', () => {
  it('treats a set with a completion time as done', () => {
    expect(isDone({ completedAt: 1 })).toBe(true);
    expect(isDone({ completedAt: null })).toBe(false);
  });

  it('finds a done set in any exercise', () => {
    expect(hasAnyDoneSet([exercise(false, 'w', 'w'), exercise(false, 'w', 'w+')])).toBe(true);
    expect(hasAnyDoneSet([exercise(false, 'w', 'w')])).toBe(false);
    expect(hasAnyDoneSet([])).toBe(false);
  });
});

describe('isWorkoutComplete', () => {
  it('is complete when every set of every exercise that was not skipped is done', () => {
    expect(isWorkoutComplete([exercise(false, 'W+', 'w+'), exercise(false, 'w+')])).toBe(true);
  });

  it('is not complete with a pending set', () => {
    expect(isWorkoutComplete([exercise(false, 'W+', 'w+'), exercise(false, 'w+', 'w')])).toBe(
      false,
    );
  });

  it('ignores the pending sets of a skipped exercise', () => {
    expect(isWorkoutComplete([exercise(false, 'w+'), exercise(true, 'w', 'w')])).toBe(true);
  });

  it('is not complete when nothing was done', () => {
    expect(isWorkoutComplete([exercise(true, 'w'), exercise(true, 'w')])).toBe(false);
    expect(isWorkoutComplete([])).toBe(false);
  });
});

describe('isExerciseDone', () => {
  const set = (kind: SetKind, completedAt: number | null) => ({ kind, completedAt });

  it('is not done with only a warm-up done', () => {
    expect(isExerciseDone({ sets: [set('warmup', 1), set('work', null)] })).toBe(false);
  });

  it('is done with a work set done, whatever the warm-up', () => {
    expect(isExerciseDone({ sets: [set('warmup', null), set('work', 1)] })).toBe(true);
  });

  it('is not done with nothing done, or with no sets', () => {
    expect(isExerciseDone({ sets: [set('work', null), set('work', null)] })).toBe(false);
    expect(isExerciseDone({ sets: [] })).toBe(false);
  });

  it('is done with no work set at all once a set is done, and not done while nothing is', () => {
    expect(isExerciseDone({ sets: [set('warmup', 1), set('warmup', null)] })).toBe(true);
    expect(isExerciseDone({ sets: [set('warmup', 1), set('warmup', 2)] })).toBe(true);
    expect(isExerciseDone({ sets: [set('warmup', null), set('warmup', null)] })).toBe(false);
  });

  it('keeps the warm-up alone as not done for an exercise that has work sets', () => {
    expect(isExerciseDone({ sets: [set('warmup', 1), set('warmup', 2), set('work', null)] })).toBe(
      false,
    );
  });

  it('counts a skipped exercise that has a done work set as done', () => {
    const skippedAfterWork = { skipped: true, sets: [set('work', 1)] };
    expect(isExerciseDone(skippedAfterWork)).toBe(true);
  });
});

describe('setOrdinal', () => {
  it('counts within the kind of the set, 1-based', () => {
    const sets = kinds('W', 'W', 'w', 'W', 'w');
    expect([0, 1, 2, 3, 4].map((index) => setOrdinal(sets, index))).toEqual([1, 2, 1, 3, 2]);
  });
});

describe('setLabel', () => {
  it('names the set by its kind and its place within the kind, capitalised like in Séries previstas (point 8)', () => {
    const sets = kinds('W', 'w', 'w', 'W');
    expect([0, 1, 2, 3].map((index) => setLabel(sets, index))).toEqual([
      'Aquec. 1',
      'Trab. 1',
      'Trab. 2',
      'Aquec. 2',
    ]);
  });
});

describe('describeSetCount', () => {
  it('gives the total and the split', () => {
    expect(describeSetCount(kinds('W', 'W', 'W', 'W', 'w', 'w', 'w', 'w', 'w'))).toBe(
      '9 séries: 4 aquec. + 5 trab.',
    );
    expect(describeSetCount(kinds('w', 'w', 'w'))).toBe('3 séries: 3 trab.');
  });

  it('uses the singular for a single set', () => {
    expect(describeSetCount(kinds('w'))).toBe('1 série: 1 trab.');
    expect(describeSetCount(kinds('W'))).toBe('1 série: 1 aquec.');
  });
});

describe('exerciseDoneLine', () => {
  const done = (
    kind: SetKind,
    measure: Measure,
    seconds: number | null,
    completedAt: number | null = 1,
  ) => ({
    kind,
    measure,
    seconds,
    completedAt,
  });
  const workDone = done('work', 'reps', null);
  const warmupDone = done('warmup', 'reps', null);
  const timed = (seconds: number) => done('work', 'time', seconds);
  const warmupTimed = (seconds: number) => done('warmup', 'time', seconds);

  it('says the sets done of all, with the singular for one', () => {
    expect(exerciseDoneLine([warmupDone, workDone, workDone, workDone])).toBe('4 de 4 séries');
    expect(exerciseDoneLine([workDone])).toBe('1 de 1 série');
  });

  it('counts only the sets that are done', () => {
    expect(exerciseDoneLine([workDone, done('work', 'reps', null, null)])).toBe('1 de 2 séries');
  });

  it('adds the total time when every done work set is measured by time', () => {
    expect(exerciseDoneLine([timed(50), timed(45), timed(40)])).toBe(
      '3 de 3 séries · tempo total 2:15',
    );
    expect(exerciseDoneLine([timed(45)])).toBe('1 de 1 série · tempo total 0:45');
  });

  it('adds no time total when a done work set is by repetitions, whatever the warm-up', () => {
    expect(exerciseDoneLine([warmupTimed(30), workDone])).toBe('2 de 2 séries');
    expect(exerciseDoneLine([timed(50), workDone])).toBe('2 de 2 séries');
  });

  it('adds no time total for work sets that are not done, nor with no work set done', () => {
    expect(exerciseDoneLine([timed(50), done('work', 'time', null, null)])).toBe(
      '1 de 2 séries · tempo total 0:50',
    );
    expect(exerciseDoneLine([warmupTimed(30)])).toBe('1 de 1 série');
  });
});

describe('spokenExerciseDoneLine', () => {
  const timed = (seconds: number) => ({
    kind: 'work' as const,
    measure: 'time' as const,
    seconds,
    completedAt: 1,
  });
  const workDone = {
    kind: 'work' as const,
    measure: 'reps' as const,
    seconds: null,
    completedAt: 1,
  };

  it('says the total time in words, as a screen reader should read it', () => {
    expect(spokenExerciseDoneLine([timed(50), timed(45), timed(40)])).toBe(
      '3 de 3 séries · tempo total 2 min 15 s',
    );
    expect(spokenExerciseDoneLine([timed(45)])).toBe('1 de 1 série · tempo total 45 s');
  });

  it('is the visible line itself when there is no time total', () => {
    expect(spokenExerciseDoneLine([workDone, workDone])).toBe('2 de 2 séries');
  });
});
