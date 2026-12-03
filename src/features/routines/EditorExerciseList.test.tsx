import { act, fireEvent, screen } from '@testing-library/react-native';
import { createRef } from 'react';
import { View, type FlatList } from 'react-native';

import type { RoutineExerciseDraft } from '@/domain/routines/types';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { colors } from '@/theme/tokens';

import { EditorExerciseList } from './EditorExerciseList';

function exercise(id: string, name: string): RoutineExerciseDraft {
  return {
    exerciseId: id,
    exerciseName: name,
    groupName: 'Peito',
    measure: 'reps',
    loadType: 'total',
    sets: [{ kind: 'work', loadGrams: 80000, reps: 10 }],
  };
}

const EXERCISES = [exercise('e1', 'Supino reto com barra'), exercise('e2', 'Voador')];

async function renderList(handlers: { onRemove?: (index: number) => void } = {}) {
  const onRemove = handlers.onRemove ?? jest.fn();
  await renderWithProviders(
    <EditorExerciseList
      header={<View />}
      listRef={createRef<FlatList<RoutineExerciseDraft>>()}
      exercises={EXERCISES}
      onOpen={jest.fn()}
      onMove={jest.fn()}
      onRemove={onRemove}
      onAdd={jest.fn()}
    />,
  );
  return onRemove;
}

describe('EditorExerciseList', () => {
  it('gives every exercise the accessible action "Tirar da ficha" that takes it out of the variation', async () => {
    const onRemove = await renderList();

    const row = screen.getByRole('button', { name: /^Voador/ });
    expect(row.props.accessibilityActions).toEqual([{ name: 'remove', label: 'Tirar da ficha' }]);

    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'remove' } });

    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledWith(1);
  });

  it('ignores an accessible action it does not know', async () => {
    const onRemove = await renderList();

    await fireEvent(screen.getByRole('button', { name: /^Voador/ }), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });

    expect(onRemove).not.toHaveBeenCalled();
  });

  // Closed, the area does not take touches (the library sets `pointerEvents: 'none'` on it), so
  // `fireEvent.press` skips it: the test calls its handler, which is what a tap on the open row runs.
  it('keeps a red "Tirar" area behind each row that takes the exercise out when tapped', async () => {
    const onRemove = await renderList();

    const areas = screen.getAllByRole('button', { name: 'Tirar' });
    expect(areas).toHaveLength(2);
    expect(screen.getAllByText('Tirar')).toHaveLength(2);
    expect(areas[0]).toHaveStyle({ backgroundColor: colors.danger, width: 84 });

    await act(async () => areas[1]?.props.onClick());

    expect(onRemove).toHaveBeenCalledWith(1);
  });

  it('still has the drag handle of each row', async () => {
    await renderList();

    expect(
      screen.getByRole('button', { name: 'Arrastar Supino reto com barra' }),
    ).toBeOnTheScreen();
  });
});
