import { fireEvent, screen, within } from '@testing-library/react-native';

import { archiveExercise, getExercise, listExercises } from '@/db/repositories/exercises';
import { seedDatabase } from '@/db/seed';
import { createTestDb } from '@/db/testing/createTestDb';
import type { Db } from '@/db/types';
import { listErrors } from '@/errors/errorLog';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { colors } from '@/theme/tokens';

import ArchivedExercisesScreen from './ArchivedExercisesScreen';
import { measureLines } from '@/testing/cutText';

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

  it('draws each one as the card of the Exercícios list with the archive foot (mockup 176)', async () => {
    const db = createTestDb();
    seedDatabase(db);
    const id = find(db, 'Voador').id;
    const now = jest.spyOn(Date, 'now').mockReturnValue(new Date(2026, 11, 7, 12, 33).getTime());
    archiveExercise(db, id);
    now.mockRestore();
    await renderWithProviders(<ArchivedExercisesScreen />, { db });

    const card = screen.getByTestId(`archived-row-${id}`);
    expect(card).toHaveStyle({ backgroundColor: colors.surface1, borderColor: colors.line1 });
    const foot = within(card).getByTestId('archived-foot');
    expect(foot).toHaveStyle({ backgroundColor: colors.surface0 });
    expect(within(foot).getByText('Arquivado em 07/12/2026')).toBeOnTheScreen();
    expect(within(foot).getByRole('button', { name: 'Reativar' })).toHaveStyle({ minHeight: 48 });
    // Never done: no "última vez em".
    expect(within(card).queryByText(/última vez em/)).not.toBeOnTheScreen();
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

  it('shows each name in up to two lines with its group tag (mockup 217)', async () => {
    const { db, ids } = dbWithArchived();
    await renderWithProviders(<ArchivedExercisesScreen />, { db });
    const id = `archived-title-${ids[0]}`;
    expect(within(screen.getByTestId(id)).getByText('Peito')).toBeOnTheScreen();
    expect(screen.getByTestId(`${id}-name`)).toHaveProp('numberOfLines', 2);
  });

  it('opens the whole name when the cut name is tapped (mockup 223)', async () => {
    const { db, ids } = dbWithArchived();
    await renderWithProviders(<ArchivedExercisesScreen />, { db });
    await measureLines(`archived-title-${ids[0]}-measure`, 3);
    await fireEvent.press(screen.getByTestId(`archived-title-${ids[0]}-name`));
    expect(screen.getByText('EXERCÍCIO')).toBeOnTheScreen();
  });

  it('does nothing when the name is not cut (mockup 223)', async () => {
    const { db, ids } = dbWithArchived();
    await renderWithProviders(<ArchivedExercisesScreen />, { db });
    await measureLines(`archived-title-${ids[0]}-measure`, 1);
    await fireEvent.press(screen.getByTestId(`archived-title-${ids[0]}-name`));
    expect(screen.queryByText('EXERCÍCIO')).not.toBeOnTheScreen();
  });
});
