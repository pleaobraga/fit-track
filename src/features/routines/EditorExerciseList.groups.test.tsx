import { fireEvent, screen, within } from '@testing-library/react-native';
import { createRef, useEffect, useState } from 'react';
import type { FlatList } from 'react-native';

import {
  joinExercises,
  moveGroup,
  normalizeGroups,
  separateGroup,
  setGroupKind,
  setGroupMembers,
} from '@/domain/routines/groups';
import type { RoutineExerciseDraft } from '@/domain/routines/types';
import { applyParts } from '@/domain/techniques/ops';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { reorder } from '@/testing/reorder';

import { EditorExerciseList, type ExerciseListRow } from './EditorExerciseList';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return { useFocusEffect: (effect: () => void) => useEffect(effect, [effect]) };
});

function exercise(id: string, name: string): RoutineExerciseDraft {
  return {
    exerciseId: id,
    exerciseName: name,
    groupName: 'Peito',
    measure: 'reps',
    loadType: 'total',
    sets: [{ kind: 'work', loadGrams: 20000, reps: 10 }],
  };
}

let current: RoutineExerciseDraft[] = [];

function Harness({ initial }: { initial: RoutineExerciseDraft[] }) {
  const [list, setList] = useState(initial);
  useEffect(() => {
    current = list;
  });
  return (
    <EditorExerciseList
      listRef={createRef<FlatList<ExerciseListRow>>()}
      title="EXERCÍCIOS"
      exercises={list}
      onOpen={jest.fn()}
      onAdd={jest.fn()}
      onMove={(from, to) =>
        setList((items) => {
          const moved = items[from]!;
          const rest = items.filter((_, i) => i !== from);
          return normalizeGroups([...rest.slice(0, to), moved, ...rest.slice(to)]);
        })
      }
      onRemove={(index) => setList((items) => normalizeGroups(items.filter((_, i) => i !== index)))}
      groups={{
        joinExercises: (indexes, kind) => setList((items) => joinExercises(items, indexes, kind)),
        separateGroup: (key) => setList((items) => separateGroup(items, key)),
        setGroupKind: (key, kind) => setList((items) => setGroupKind(items, key, kind)),
        setGroupMembers: (key, indexes) => setList((items) => setGroupMembers(items, key, indexes)),
        moveGroup: (key, toIndex) => setList((items) => moveGroup(items, key, toIndex)),
      }}
    />
  );
}

const FOUR = [
  exercise('e1', 'Desenvolvimento'),
  exercise('e2', 'Extensão lombar'),
  exercise('e3', 'Face pull'),
  exercise('e4', 'Flexão de braço'),
];

async function join(names: string[]) {
  await fireEvent.press(screen.getByRole('button', { name: 'Juntar' }));
  for (const name of names) {
    await fireEvent.press(within(screen.getByTestId('join-sheet')).getByRole('checkbox', { name }));
  }
}

describe('EditorExerciseList with groups', () => {
  it('is today’s list plus "Juntar" with no group', async () => {
    await renderWithProviders(<Harness initial={FOUR} />);
    expect(screen.getByRole('button', { name: 'Juntar' })).toBeOnTheScreen();
    expect(screen.queryByTestId('group-frame')).not.toBeOnTheScreen();
  });

  it('joins two into a bi-set frame with both cards, next to each other', async () => {
    await renderWithProviders(<Harness initial={FOUR} />);
    await join(['Extensão lombar', 'Flexão de braço']);
    const button = screen.getByRole('button', { name: 'Juntar 2 exercícios' });
    await fireEvent.press(button);
    const frame = screen.getByTestId('group-frame');
    expect(within(frame).getByText('Bi-set')).toBeOnTheScreen();
    expect(within(frame).getByText('Extensão lombar')).toBeOnTheScreen();
    expect(within(frame).getByText('Flexão de braço')).toBeOnTheScreen();
    expect(current.map((item) => item.exerciseId)).toEqual(['e1', 'e2', 'e4', 'e3']);
  });

  it('suggests "Tri-set" for three, and needs two to join', async () => {
    await renderWithProviders(<Harness initial={FOUR} />);
    await join(['Desenvolvimento']);
    expect(screen.getByRole('button', { name: 'Juntar 1 exercício' })).toBeDisabled();
    await join([]);
    await fireEvent.press(
      within(screen.getByTestId('join-sheet')).getByRole('checkbox', { name: 'Face pull' }),
    );
    await fireEvent.press(
      within(screen.getByTestId('join-sheet')).getByRole('checkbox', { name: 'Flexão de braço' }),
    );
    expect(screen.getByRole('button', { name: 'Tri-set', selected: true })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Juntar 3 exercícios' }));
    expect(current.filter((item) => item.group?.kind === 'tri_set')).toHaveLength(3);
  });

  it('dissolves a group of two when one is taken out', async () => {
    await renderWithProviders(
      <Harness
        initial={FOUR.map((item, i) =>
          i >= 2 ? { ...item, group: { key: 1, kind: 'bi_set' as const } } : item,
        )}
      />,
    );
    expect(screen.getByTestId('group-frame')).toBeOnTheScreen();
    // "Tirar da ficha", the accessible action of the swipe.
    await fireEvent(
      screen.getByRole('button', { name: /^Flexão de braço/ }),
      'accessibilityAction',
      {
        nativeEvent: { actionName: 'remove' },
      },
    );
    expect(screen.queryByTestId('group-frame')).not.toBeOnTheScreen();
    expect(current.every((item) => (item.group ?? null) === null)).toBe(true);
  });

  it('separates from the group sheet, the exercises staying where they were', async () => {
    await renderWithProviders(
      <Harness
        initial={FOUR.map((item, i) =>
          i >= 2 ? { ...item, group: { key: 1, kind: 'bi_set' as const } } : item,
        )}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Bi-set, 2 exercícios' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Superset' }));
    expect(current[2]?.group?.kind).toBe('superset');
    await fireEvent.press(screen.getByRole('button', { name: 'Separar os exercícios' }));
    expect(screen.queryByTestId('group-frame')).not.toBeOnTheScreen();
    expect(current.map((item) => item.exerciseId)).toEqual(['e1', 'e2', 'e3', 'e4']);
  });

  it('drags a group as one row', async () => {
    await renderWithProviders(
      <Harness
        initial={FOUR.map((item, i) =>
          i >= 2 ? { ...item, group: { key: 1, kind: 'bi_set' as const } } : item,
        )}
      />,
    );
    // rows: e1, e2, [e3 e4]; the group to the top
    await reorder('exercise-list', 2, 0);
    expect(current.map((item) => item.exerciseId)).toEqual(['e3', 'e4', 'e1', 'e2']);
    // a lone exercise below the group
    await reorder('exercise-list', 1, 2);
    expect(current.map((item) => item.exerciseId)).toEqual(['e3', 'e4', 'e2', 'e1']);
  });

  it('shows the technique on the exercise card: a dash and its name', async () => {
    const withDrop = {
      ...FOUR[0]!,
      sets: [
        {
          kind: 'work' as const,
          loadGrams: 20000,
          reps: 10,
          technique: applyParts(null, 'drop_set', {
            plannedLoadGrams: 20000,
            plannedReps: 10,
            loadGrams: null,
            reps: null,
          }),
        },
      ],
    };
    await renderWithProviders(<Harness initial={[withDrop, FOUR[1]!]} />);
    expect(screen.getByText(' · drop set')).toBeOnTheScreen();
    expect(screen.getAllByTestId('mini-plate-mark', { includeHiddenElements: true })).toHaveLength(
      1,
    );
  });
});
