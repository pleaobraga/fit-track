import { fireEvent, screen, within } from '@testing-library/react-native';

import { archiveExercise, getExercise, listExercises } from '@/db/repositories/exercises';
import { seedDatabase } from '@/db/seed';
import { createTestDb } from '@/db/testing/createTestDb';
import type { Db } from '@/db/types';
import { listErrors } from '@/errors/errorLog';
import { renderWithProviders } from '@/testing/renderWithProviders';

import ArchivedExercisesScreen from './ArchivedExercisesScreen';

const mockBack = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ back: mockBack }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

beforeEach(() => mockBack.mockReset());

function find(db: Db, name: string) {
  const found = listExercises(db).find((item) => item.name === name);
  if (!found) throw new Error(`Exercise not found: ${name}`);
  return found;
}

function dbWithArchived(): { db: Db; ids: string[] } {
  const db = createTestDb();
  seedDatabase(db);
  const ids = ['Voador', 'Barra fixa'].map((name) => find(db, name).id);
  ids.forEach((id) => archiveExercise(db, id));
  return { db, ids };
}

describe('ArchivedExercisesScreen', () => {
  it('lists only the archived exercises, each with its group tag', async () => {
    const { db, ids } = dbWithArchived();
    await renderWithProviders(<ArchivedExercisesScreen />, { db });

    const rows = screen.getAllByTestId(/^archived-row-/);
    expect(rows).toHaveLength(2);
    const voador = within(screen.getByTestId(`archived-row-${ids[0]}`));
    expect(voador.getByText('Voador')).toBeOnTheScreen();
    expect(voador.getByText('Peito')).toBeOnTheScreen();
    expect(screen.queryByText('Crossover na polia')).not.toBeOnTheScreen();
  });

  it('brings an exercise back with a toast', async () => {
    const { db, ids } = dbWithArchived();
    await renderWithProviders(<ArchivedExercisesScreen />, { db });

    const row = within(screen.getByTestId(`archived-row-${ids[0]}`));
    await fireEvent.press(row.getByRole('button', { name: 'Reativar' }));

    expect(getExercise(db, ids[0] ?? '')?.archivedAt).toBeNull();
    expect(getExercise(db, ids[1] ?? '')?.archivedAt).not.toBeNull();
    expect(screen.getByText('Exercício reativado')).toBeOnTheScreen();
    expect(screen.queryByTestId(`archived-row-${ids[0]}`)).not.toBeOnTheScreen();
    expect(screen.getByTestId(`archived-row-${ids[1]}`)).toBeOnTheScreen();
  });

  it('reports a failed reactivation as an error and a successful one with its toast', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { db, ids } = dbWithArchived();
    await renderWithProviders(<ArchivedExercisesScreen />, { db });
    // Only the first write fails: recording the error in the log goes through the database too.
    jest.spyOn(db, 'transaction').mockImplementationOnce(() => {
      throw new Error('disk full');
    });

    const row = within(screen.getByTestId(`archived-row-${ids[0]}`));
    await fireEvent.press(row.getByRole('button', { name: 'Reativar' }));

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(listErrors(db)[0]?.message).toBe('disk full');
    expect(listErrors(db)[0]).toMatchObject({
      screen: 'Exercícios arquivados',
      action: 'reativar exercício',
    });
    expect(screen.queryByText('Exercício reativado')).not.toBeOnTheScreen();
    expect(screen.getByTestId(`archived-row-${ids[0]}`)).toBeOnTheScreen();

    // The failure left nothing behind: the next press reactivates and says so.
    await fireEvent.press(row.getByRole('button', { name: 'Reativar' }));
    expect(screen.getByText('Exercício reativado')).toBeOnTheScreen();
    expect(screen.queryByTestId(`archived-row-${ids[0]}`)).not.toBeOnTheScreen();
    consoleError.mockRestore();
  });

  it('goes back', async () => {
    await renderWithProviders(<ArchivedExercisesScreen />, { db: dbWithArchived().db });
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});
