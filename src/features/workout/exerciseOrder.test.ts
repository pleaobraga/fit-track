import type { WorkoutExercise } from '@/domain/workouts/types';

import {
  nextPendingPosition,
  nextPosition,
  positionAfterSkip,
  positionInProgress,
  previousPosition,
} from './exerciseOrder';

/** Exercises named by letter; an upper-case letter is a skipped one. */
function exercisesOf(letters: string): WorkoutExercise[] {
  return [...letters].map((letter) => ({
    id: `row-${letter}`,
    exerciseId: `exercise-${letter}`,
    exerciseName: letter,
    groupName: 'Costas',
    originalExerciseName: null,
    defaultMeasure: 'reps',
    defaultLoadType: 'total',
    skipped: letter === letter.toUpperCase(),
    sets: [],
  }));
}

/**
 * Exercises by what is left to do: P has a set to do, D has every set done, S is skipped with a set
 * still to do. A `*` after a letter marks the exercise at `position`.
 */
function pendingOf(spec: string): { exercises: WorkoutExercise[]; position: number } {
  const letters = [...spec.replace(/\*/g, '')];
  const position = [...spec.replace(/\*/g, '#')].findIndex((char) => char === '#') - 1;
  const exercises = exercisesOf(letters.join('').toLowerCase()).map((exercise, index) => {
    const done = { ...setOf(`${exercise.id}-1`), completedAt: 1 };
    const second = setOf(`${exercise.id}-2`);
    return {
      ...exercise,
      skipped: letters[index] === 'S',
      sets: [done, letters[index] === 'D' ? { ...second, completedAt: 1 } : second],
    };
  });
  return { exercises, position };
}

function setOf(id: string): WorkoutExercise['sets'][number] {
  return {
    id,
    kind: 'work',
    measure: 'reps',
    planned: true,
    plannedLoadGrams: null,
    plannedReps: 10,
    plannedSeconds: null,
    loadGrams: null,
    reps: null,
    seconds: null,
    completedAt: null,
    loadType: 'total',
  };
}

describe('exerciseOrder', () => {
  it('walks over skipped exercises', () => {
    const exercises = exercisesOf('aBc');

    expect(nextPosition(exercises, 0)).toBe(2);
    expect(previousPosition(exercises, 2)).toBe(0);
    // From a skipped exercise (opened from the summary) it still walks to the ones around it.
    expect(nextPosition(exercises, 1)).toBe(2);
    expect(previousPosition(exercises, 1)).toBe(0);
  });

  it('has no previous at the first and no next at the last', () => {
    const exercises = exercisesOf('abc');
    expect(previousPosition(exercises, 0)).toBeNull();
    expect(nextPosition(exercises, 2)).toBeNull();

    // Skipped exercises at the ends leave nothing to walk to either.
    const skippedAtEnds = exercisesOf('AbC');
    expect(previousPosition(skippedAtEnds, 1)).toBeNull();
    expect(nextPosition(skippedAtEnds, 1)).toBeNull();
  });

  it('goes to the next one after a skip, or back when it was the last, or nowhere', () => {
    expect(positionAfterSkip(exercisesOf('abc'), 0)).toBe(1);
    expect(positionAfterSkip(exercisesOf('aBc'), 0)).toBe(2);
    expect(positionAfterSkip(exercisesOf('abc'), 2)).toBe(1);
    expect(positionAfterSkip(exercisesOf('aBc'), 2)).toBe(0);
    expect(positionAfterSkip(exercisesOf('a'), 0)).toBeNull();
    expect(positionAfterSkip(exercisesOf('AbC'), 1)).toBeNull();
  });

  it('keeps the current exercise in progress, or falls to the first one not skipped', () => {
    expect(positionInProgress(exercisesOf('abc'), 1)).toBe(1);
    expect(positionInProgress(exercisesOf('aBc'), 1)).toBe(0);
    expect(positionInProgress(exercisesOf('AbC'), 2)).toBe(1);
    expect(positionInProgress(exercisesOf('AB'), 0)).toBeNull();
  });

  describe('nextPendingPosition', () => {
    it('leads to the next exercise with a set to do', () => {
      const { exercises, position } = pendingOf('DD*PP');
      expect(nextPendingPosition(exercises, position)).toBe(2);
    });

    it('goes on from the top when the end is reached', () => {
      const { exercises, position } = pendingOf('PDD*');
      expect(nextPendingPosition(exercises, position)).toBe(0);
    });

    it('passes over skipped and fully done exercises', () => {
      const { exercises, position } = pendingOf('D*SDP');
      expect(nextPendingPosition(exercises, position)).toBe(3);
    });

    it('never leads to the exercise itself, and gives null when no other has a set to do', () => {
      const alone = pendingOf('P*');
      expect(nextPendingPosition(alone.exercises, alone.position)).toBeNull();
      const finished = pendingOf('D*DS');
      expect(nextPendingPosition(finished.exercises, finished.position)).toBeNull();
    });
  });
});
