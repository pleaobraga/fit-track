import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { NotDoneExercise } from '@/domain/workouts/doneOnly';
import type { WorkoutExercise } from '@/domain/workouts/types';
import { colors } from '@/theme/tokens';

import { NotDoneCard } from './NotDoneCard';

function item(
  name: string,
  groupName: string,
  position: number,
  reason: NotDoneExercise['reason'],
): NotDoneExercise {
  const exercise: WorkoutExercise = {
    id: `we-${position}`,
    exerciseId: `ex-${position}`,
    exerciseName: name,
    groupName,
    originalExerciseName: null,
    defaultMeasure: 'reps',
    defaultLoadType: 'total',
    skipped: reason === 'skipped',
    sets: [],
  };
  return { exercise, position, reason };
}

const items = [
  item('Puxada alta pela frente', 'Costas', 2, 'skipped'),
  item('Rosca direta com barra', 'Bíceps', 3, 'warmup_only'),
  item('Supino reto', 'Peito', 5, 'not_done'),
];

describe('NotDoneCard', () => {
  it('is recessed (surface0), open or closed, with raised group tags (mockup 146, D7)', async () => {
    await render(<NotDoneCard items={items} onOpen={jest.fn()} />);
    expect(StyleSheet.flatten(screen.getByTestId('not-done-card').props.style)).toMatchObject({
      backgroundColor: colors.surface0,
    });
  });

  it('opens collapsed with "3 exercícios não feitos" and no rows', async () => {
    await render(<NotDoneCard items={items} onOpen={jest.fn()} />);

    const top = screen.getByRole('button', { name: '3 exercícios não feitos' });
    expect(top).toBeOnTheScreen();
    expect(top).toBeCollapsed();
    expect(screen.queryByText('Puxada alta pela frente')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('not-done-Puxada alta pela frente')).not.toBeOnTheScreen();
  });

  it('expands in place with name, group tag and reason, the name not struck through', async () => {
    await render(<NotDoneCard items={items} onOpen={jest.fn()} />);

    await fireEvent.press(screen.getByRole('button', { name: '3 exercícios não feitos' }));

    expect(screen.getByRole('button', { name: '3 exercícios não feitos' })).toBeExpanded();
    for (const text of [
      'Puxada alta pela frente',
      'Costas',
      'pulado',
      'Rosca direta com barra',
      'Bíceps',
      'só aquecimento',
      'Supino reto',
      'Peito',
      'não feito',
    ]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    for (const name of ['Puxada alta pela frente', 'Rosca direta com barra', 'Supino reto']) {
      const style = StyleSheet.flatten(screen.getByText(name).props.style);
      expect(style.textDecorationLine).toBeUndefined();
    }
  });

  it('collapses again on a second press of the top', async () => {
    await render(<NotDoneCard items={items} onOpen={jest.fn()} />);
    const top = () => screen.getByRole('button', { name: '3 exercícios não feitos' });

    await fireEvent.press(top());
    await fireEvent.press(top());

    expect(top()).toBeCollapsed();
    expect(screen.queryByText('Puxada alta pela frente')).not.toBeOnTheScreen();
  });

  it('uses the singular title for one exercise', async () => {
    await render(<NotDoneCard items={items.slice(0, 1)} onOpen={jest.fn()} />);

    expect(screen.getByText('1 exercício não feito')).toBeOnTheScreen();
  });

  it('opens the exercise at its position in the whole workout, whatever the reason', async () => {
    const onOpen = jest.fn();
    await render(<NotDoneCard items={items} onOpen={onOpen} />);
    await fireEvent.press(screen.getByRole('button', { name: '3 exercícios não feitos' }));

    await fireEvent.press(screen.getByTestId('not-done-Puxada alta pela frente'));
    await fireEvent.press(screen.getByTestId('not-done-Rosca direta com barra'));
    await fireEvent.press(screen.getByTestId('not-done-Supino reto'));

    expect(onOpen.mock.calls).toEqual([[2], [3], [5]]);
  });

  it('draws nothing without exercises', async () => {
    await render(<NotDoneCard items={[]} onOpen={jest.fn()} />);

    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });
});
