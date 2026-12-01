import type { WorkoutExercise } from '@/domain/workouts/types';

import {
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
    skipped: letter === letter.toUpperCase(),
    sets: [],
  }));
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
});
