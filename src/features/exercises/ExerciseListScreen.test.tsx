import { fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { archiveExercise, listExercises } from '@/db/repositories/exercises';
import { seedDatabase } from '@/db/seed';
import { createTestDb } from '@/db/testing/createTestDb';
import type { Db } from '@/db/types';
import { renderWithProviders } from '@/testing/renderWithProviders';

import ExerciseListScreen from './ExerciseListScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

beforeEach(() => mockPush.mockReset());

function seededDb(): Db {
  const db = createTestDb();
  seedDatabase(db);
  return db;
}

function idOf(db: Db, name: string): string {
  const found = listExercises(db).find((item) => item.name === name);
  if (!found) throw new Error(`Exercise not found: ${name}`);
  return found.id;
}

describe('ExerciseListScreen', () => {
  it('shows every exercise with its group tag', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseListScreen />, { db });

    const [first] = listExercises(db);
    expect(first).toBeDefined();
    const firstRow = within(screen.getByTestId(`exercise-row-${first?.id}`));
    expect(firstRow.getByText(first?.name ?? '')).toBeOnTheScreen();
    expect(firstRow.getByText(first?.group.name ?? '')).toBeOnTheScreen();

    // "Voador" is far down the list, so reach it through its group.
    await fireEvent.press(screen.getByRole('button', { name: 'Peito' }));
    const voador = within(screen.getByTestId(`exercise-row-${idOf(db, 'Voador')}`));
    expect(voador.getByText('Voador')).toBeOnTheScreen();
    expect(voador.getByText('Peito')).toBeOnTheScreen();
  });

  it('lists the exercises in alphabetical order, ignoring accents', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseListScreen />, { db });

    const expected = listExercises(db)
      .slice(0, 5)
      .map((item) => `exercise-row-${item.id}`);
    const shown = screen
      .getAllByTestId(/^exercise-row-/)
      .slice(0, 5)
      .map((row) => row.props.testID);
    expect(shown).toEqual(expected);
  });

  it('does not list archived exercises', async () => {
    const db = seededDb();
    archiveExercise(db, idOf(db, 'Voador'));
    await renderWithProviders(<ExerciseListScreen />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Peito' }));
    expect(screen.queryByText('Voador')).not.toBeOnTheScreen();
    expect(screen.getByText('Crossover na polia')).toBeOnTheScreen();
  });

  it('filters while typing, ignoring accents', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseListScreen />, { db });

    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'triceps');

    const triceps = listExercises(db).filter((item) => item.group.name === 'Tríceps');
    const rows = screen.getAllByTestId(/^exercise-row-/);
    expect(rows).toHaveLength(triceps.length);
    // The word is also marked inside the names, so a row can hold "Tríceps" more than once.
    rows.forEach((row) => expect(within(row).getAllByText('Tríceps').length).toBeGreaterThan(0));
    expect(screen.queryByText('Voador')).not.toBeOnTheScreen();
  });

  it('filters by muscle group chip', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseListScreen />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Costas' }));

    const rows = screen.getAllByTestId(/^exercise-row-/);
    expect(rows).toHaveLength(13);
    rows.forEach((row) => expect(within(row).getByText('Costas')).toBeOnTheScreen());

    await fireEvent.press(screen.getByRole('button', { name: 'Todos' }));
    expect(screen.getAllByTestId(/^exercise-row-/).length).toBeGreaterThan(13);
  });

  it('combines the group chip with the search', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseListScreen />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Costas' }));
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'remada');

    const rows = screen.getAllByTestId(/^exercise-row-/);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThan(13);
    rows.forEach((row) => expect(within(row).getByText('Costas')).toBeOnTheScreen());
  });

  it('shows a message when nothing matches', async () => {
    await renderWithProviders(<ExerciseListScreen />, { db: seededDb() });

    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'zzzz');

    expect(screen.getByText('Nenhum exercício encontrado')).toBeOnTheScreen();
    expect(screen.queryAllByTestId(/^exercise-row-/)).toHaveLength(0);
  });

  it('shows the groups in the filter strip, "Todos" first', async () => {
    await renderWithProviders(<ExerciseListScreen />, { db: seededDb() });

    const chips = within(screen.getByTestId('group-filter'))
      .getAllByRole('button')
      .map((chip) => within(chip).getByText(/.+/).props.children as string);
    expect(chips.slice(0, 3)).toEqual(['Todos', 'Peito', 'Costas']);
  });

  it('lets a drag on the list close the keyboard, so the last rows can be reached', async () => {
    await renderWithProviders(<ExerciseListScreen />, { db: seededDb() });
    expect(screen.getByTestId('exercise-list')).toHaveProp('keyboardDismissMode', 'on-drag');
  });

  it('opens the form from the add button and from an exercise', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseListScreen />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Novo' }));
    expect(mockPush).toHaveBeenLastCalledWith('/exercises/new');

    const [first] = listExercises(db);
    await fireEvent.press(screen.getByTestId(`exercise-row-${first?.id}`));
    expect(mockPush).toHaveBeenLastCalledWith(`/exercises/${first?.id}`);
  });

  it('links to the archived exercises only when there are some', async () => {
    const db = seededDb();
    const { unmount } = await renderWithProviders(<ExerciseListScreen />, { db });
    expect(screen.queryByText(/Exercícios arquivados/)).not.toBeOnTheScreen();
    await unmount();

    archiveExercise(db, idOf(db, 'Voador'));
    archiveExercise(db, idOf(db, 'Barra fixa'));
    await renderWithProviders(<ExerciseListScreen />, { db });

    await fireEvent.press(screen.getByText('Exercícios arquivados (2)'));
    expect(mockPush).toHaveBeenLastCalledWith('/exercises/archived');
  });

  it('keeps the filter strip at the height of its chips and reaches the tab bar', async () => {
    await renderWithProviders(<ExerciseListScreen />, { db: seededDb() });

    // A horizontal ScrollView shrinks by default, which cut the chips at the bottom.
    const strip = StyleSheet.flatten(screen.getByTestId('group-filter').props.style);
    expect(strip.flexShrink).toBe(0);
    expect(strip.flexGrow).toBe(0);
    // The tab bar already sits above the bottom inset, so the screen adds none of its own.
    expect(screen.getByTestId('screen-safe-area').props.edges).toMatchObject({ bottom: 'off' });
  });
});
