import { fireEvent, render, screen } from '@testing-library/react-native';

import type { WorkoutSet } from '@/domain/workouts/types';

import { ExerciseDoneCard } from './ExerciseDoneCard';

function doneSet(index: number, overrides: Partial<WorkoutSet> = {}): WorkoutSet {
  return {
    id: `set-${index}`,
    kind: 'work',
    measure: 'reps',
    planned: true,
    plannedLoadGrams: null,
    plannedReps: null,
    plannedSeconds: null,
    loadGrams: 50_000,
    reps: 10,
    seconds: null,
    completedAt: 1000 + index,
    loadType: 'total',
    ...overrides,
  };
}

describe('ExerciseDoneCard', () => {
  it('says "Séries deste exercício feitas" with the line and "Mais uma série", which calls onAddSet', async () => {
    const onAddSet = jest.fn();
    await render(
      <ExerciseDoneCard
        sets={[doneSet(0, { kind: 'warmup' }), doneSet(1), doneSet(2), doneSet(3)]}
        onAddSet={onAddSet}
      />,
    );

    expect(screen.getByText('Séries deste exercício feitas')).toBeOnTheScreen();
    expect(screen.getByText('4 de 4 séries')).toBeOnTheScreen();
    // The + is the accent plus icon, not text (D10, mockup 149 · Option 1).
    expect(screen.getByText('Mais uma série')).toBeOnTheScreen();
    expect(screen.queryByText('+ Mais uma série')).toBeNull();
    expect(screen.getByTestId('add-set-plus', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(onAddSet).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Mais uma série' }));

    expect(onAddSet).toHaveBeenCalledTimes(1);
  });

  it('adds the time total when every work set was by time', async () => {
    const timed = (index: number, seconds: number) =>
      doneSet(index, { measure: 'time', reps: null, seconds });
    await render(
      <ExerciseDoneCard sets={[timed(0, 50), timed(1, 45), timed(2, 40)]} onAddSet={jest.fn()} />,
    );

    expect(screen.getByText('3 de 3 séries · tempo total 2:15')).toBeOnTheScreen();
    // A screen reader would read the clock badly: it gets the time in words.
    expect(screen.getByLabelText('3 de 3 séries · tempo total 2 min 15 s')).toBeOnTheScreen();
  });
});
