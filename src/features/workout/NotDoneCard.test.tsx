import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { NotDoneExercise } from '@/domain/workouts/doneOnly';
import type { WorkoutExercise } from '@/domain/workouts/types';
import { colors } from '@/theme/tokens';

import { NotDoneCard } from './NotDoneCard';
import { measureLines } from '@/testing/cutText';
import { renderWithProviders } from '@/testing/renderWithProviders';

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
  it('is recessed (surface0), open or closed (mockup 146, D7)', async () => {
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

  it('draws each item like the card of a done exercise, muted (mockup 193 · option 1)', async () => {
    type Set = WorkoutExercise['sets'][number];
    const set = (kind: Set['kind'], completedAt: number | null) => ({ kind, completedAt }) as Set;
    const warmupOnly = item('Desenvolvimento com halteres', 'Ombros', 2, 'warmup_only');
    warmupOnly.exercise.sets = [set('warmup', 1), set('work', null), set('work', null)];
    await render(<NotDoneCard items={[warmupOnly]} onOpen={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: '1 exercício não feito' }));

    // First line: the name, muted, with the tag on its right while the name keeps to one line
    // (below it otherwise, mockup 217).
    const title = screen.getByTestId('not-done-title-Desenvolvimento com halteres');
    expect(
      StyleSheet.flatten(
        screen.getByTestId('not-done-title-Desenvolvimento com halteres-row').props.style,
      ),
    ).toMatchObject({ flexDirection: 'row' });
    expect(screen.getByText('Desenvolvimento com halteres')).toHaveStyle({
      color: colors.textMuted,
    });
    expect(within(title).getByText('Ombros')).toBeOnTheScreen();
    // Second line: a dumbbell per planned set, the warm-up done filled, then the reason.
    const sets = within(screen.getByTestId('not-done-sets-Desenvolvimento com halteres'));
    expect(sets.getAllByTestId('mini-plate', { includeHiddenElements: true })).toHaveLength(3);
    expect(sets.getByText('só aquecimento')).toHaveStyle({ color: colors.textMuted });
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

  it('shows each name in up to two lines with its group tag (mockup 217)', async () => {
    await render(<NotDoneCard items={items} onOpen={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: '3 exercícios não feitos' }));
    const [first] = items;
    const id = `not-done-title-${first?.exercise.exerciseName}`;
    expect(
      within(screen.getByTestId(id)).getByText(first?.exercise.groupName ?? ''),
    ).toBeOnTheScreen();
    expect(screen.getByTestId(`${id}-name`)).toHaveProp('numberOfLines', 2);
  });

  describe('the whole name of a cut name (mockup 223)', () => {
    const measure = 'not-done-title-Puxada alta pela frente-measure';
    const open = async () => {
      await fireEvent.press(screen.getByRole('button', { name: '3 exercícios não feitos' }));
    };

    it('opens on a long press of the row', async () => {
      await renderWithProviders(<NotDoneCard items={items} onOpen={jest.fn()} />);
      await open();
      await measureLines(measure, 3);
      await fireEvent(screen.getByTestId('not-done-Puxada alta pela frente'), 'longPress');
      expect(screen.getByText('EXERCÍCIO')).toBeOnTheScreen();
    });

    it('does nothing when the name is not cut', async () => {
      await renderWithProviders(<NotDoneCard items={items} onOpen={jest.fn()} />);
      await open();
      await measureLines(measure, 1);
      await fireEvent(screen.getByTestId('not-done-Puxada alta pela frente'), 'longPress');
      expect(screen.queryByText('EXERCÍCIO')).not.toBeOnTheScreen();
    });
  });
});
