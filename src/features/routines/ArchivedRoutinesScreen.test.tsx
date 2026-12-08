import { fireEvent, screen, within } from '@testing-library/react-native';

import { archiveRoutine, listRoutines } from '@/db/repositories/routines';
import { listErrors } from '@/errors/errorLog';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { colors } from '@/theme/tokens';
import { exerciseDraft, saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import ArchivedRoutinesScreen from './ArchivedRoutinesScreen';
import * as routinesHook from './useRoutines';
import { measureLines } from '@/testing/cutText';

const mockBack = jest.fn();
const mockPush = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ back: mockBack, push: mockPush }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

beforeEach(() => {
  mockBack.mockReset();
  mockPush.mockReset();
});

function dbWithArchived() {
  const db = seededDb();
  const active = saveTestRoutine(db);
  const c = saveTestRoutine(db, {
    name: 'Ficha C',
    variations: [
      { exercises: [exerciseDraft(db, 'Leg press 45°'), exerciseDraft(db, 'Abdominal supra')] },
    ],
  });
  const d = saveTestRoutine(db, {
    name: 'Ficha D',
    variations: [{ exercises: [exerciseDraft(db, 'Voador'), exerciseDraft(db, 'Barra fixa')] }],
  });
  // Archived on a known local day, so the date shown is predictable.
  const now = jest.spyOn(Date, 'now').mockReturnValue(new Date(2026, 10, 30, 18, 42).getTime());
  archiveRoutine(db, c);
  archiveRoutine(db, d);
  now.mockRestore();
  return { db, active, c, d };
}

describe('ArchivedRoutinesScreen', () => {
  it('lists only the archived routines, with groups, archive date and workouts', async () => {
    const { db, active, c } = dbWithArchived();
    await renderWithProviders(<ArchivedRoutinesScreen />, { db });

    expect(screen.getAllByTestId(/^archived-row-/)).toHaveLength(2);
    expect(screen.queryByTestId(`archived-row-${active}`)).not.toBeOnTheScreen();
    const row = within(screen.getByTestId(`archived-row-${c}`));
    expect(row.getByText('Ficha C')).toBeOnTheScreen();
    expect(row.getByText('Quadríceps')).toBeOnTheScreen();
    expect(row.getByText('Abdômen')).toBeOnTheScreen();
    expect(row.getByText('Nenhum treino feito com ela.')).toBeOnTheScreen();
    expect(
      within(row.getByTestId('archived-foot')).getByText('Arquivada em 30/11/2026'),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('archived-note')).getByText(
        'Fichas arquivadas não entram no calendário. Os treinos feitos com elas continuam no histórico e nas análises.',
      ),
    ).toBeOnTheScreen();
  });

  it('draws each one as the card of the Fichas list, with the whole name (mockup 171)', async () => {
    const { db, c } = dbWithArchived();
    await renderWithProviders(<ArchivedRoutinesScreen />, { db });

    const card = screen.getByTestId(`archived-row-${c}`);
    expect(card).toHaveStyle({ backgroundColor: colors.surface1, borderColor: colors.line1 });
    expect(within(card).getByText('Ficha C')).not.toHaveProp('numberOfLines', 1);
    expect(within(card).getByTestId('archived-foot')).toHaveStyle({
      backgroundColor: colors.surface0,
    });
    expect(within(card).getByRole('button', { name: 'Reativar' })).toHaveStyle({ minHeight: 48 });
    expect(screen.getByTestId('archived-note')).toHaveStyle({
      backgroundColor: colors.surface0,
      borderColor: colors.line1,
    });
  });

  it('opens an archived routine from the archived list', async () => {
    const { db, c } = dbWithArchived();
    await renderWithProviders(<ArchivedRoutinesScreen />, { db });

    await fireEvent.press(within(screen.getByTestId(`archived-row-${c}`)).getByText('Ficha C'));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenLastCalledWith(`/routines/view/${c}`);
  });

  it('brings a routine back from the row without opening it', async () => {
    const { db, c } = dbWithArchived();
    await renderWithProviders(<ArchivedRoutinesScreen />, { db });

    await fireEvent.press(
      within(screen.getByTestId(`archived-row-${c}`)).getByRole('button', { name: 'Reativar' }),
    );

    expect(mockPush).not.toHaveBeenCalled();
  });

  it('brings a routine back with a toast', async () => {
    const { db, c, d } = dbWithArchived();
    await renderWithProviders(<ArchivedRoutinesScreen />, { db });

    const row = within(screen.getByTestId(`archived-row-${c}`));
    await fireEvent.press(row.getByRole('button', { name: 'Reativar' }));

    expect(listRoutines(db).map((item) => item.id)).toContain(c);
    expect(listRoutines(db, { archived: true }).map((item) => item.id)).toEqual([d]);
    expect(screen.getByText('Ficha C reativada')).toBeOnTheScreen();
    expect(screen.queryByTestId(`archived-row-${c}`)).not.toBeOnTheScreen();
    expect(screen.getByTestId(`archived-row-${d}`)).toBeOnTheScreen();
  });

  it('keeps the routine reactivated, and reports no failed write, when telling the other screens fails', async () => {
    const { db, c } = dbWithArchived();
    await renderWithProviders(<ArchivedRoutinesScreen />, { db });
    jest.spyOn(routinesHook, 'notifyRoutinesChanged').mockImplementationOnce(() => {
      throw new Error('listener failed');
    });

    const row = within(screen.getByTestId(`archived-row-${c}`));
    await expect(fireEvent.press(row.getByRole('button', { name: 'Reativar' }))).rejects.toThrow(
      'listener failed',
    );

    expect(listRoutines(db).map((item) => item.id)).toContain(c);
    expect(listErrors(db)).toHaveLength(0);
    expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
    jest.restoreAllMocks();
  });

  it('says so when no routine is archived', async () => {
    await renderWithProviders(<ArchivedRoutinesScreen />, { db: seededDb() });

    expect(screen.getByText('Nenhuma ficha arquivada')).toBeOnTheScreen();
  });

  it('reports a failed reactivation as an error and a successful one with its toast', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { db, c } = dbWithArchived();
    await renderWithProviders(<ArchivedRoutinesScreen />, { db });
    // Only the first write fails: recording the error in the log goes through the database too.
    jest.spyOn(db, 'update').mockImplementationOnce(() => {
      throw new Error('disk full');
    });

    const row = within(screen.getByTestId(`archived-row-${c}`));
    await fireEvent.press(row.getByRole('button', { name: 'Reativar' }));

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(listErrors(db)[0]?.message).toBe('disk full');
    expect(screen.queryByText('Ficha C reativada')).not.toBeOnTheScreen();
    expect(screen.getByTestId(`archived-row-${c}`)).toBeOnTheScreen();
    expect(listErrors(db)[0]).toMatchObject({
      screen: 'Fichas arquivadas',
      action: 'reativar ficha',
    });

    // The failure left nothing behind: the next press reactivates and says so.
    await fireEvent.press(row.getByRole('button', { name: 'Reativar' }));
    expect(screen.getByText('Ficha C reativada')).toBeOnTheScreen();
    expect(listRoutines(db).map((item) => item.id)).toContain(c);
    consoleError.mockRestore();
  });

  it('goes back', async () => {
    await renderWithProviders(<ArchivedRoutinesScreen />, { db: dbWithArchived().db });
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('gives the routine name up to two lines (mockup 219)', async () => {
    const { db, c } = dbWithArchived();
    await renderWithProviders(<ArchivedRoutinesScreen />, { db });
    expect(within(screen.getByTestId(`archived-row-${c}`)).getByText('Ficha C')).toHaveProp(
      'numberOfLines',
      2,
    );
  });

  it('opens the whole name on a long press when it is cut (mockup 223)', async () => {
    const { db, c } = dbWithArchived();
    await renderWithProviders(<ArchivedRoutinesScreen />, { db });
    await measureLines(`archived-name-${c}-measure`, 3);
    await fireEvent(screen.getByTestId(`archived-open-${c}`), 'longPress');
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
  });

  it('does nothing on a long press when the name is not cut (mockup 223)', async () => {
    const { db, c } = dbWithArchived();
    await renderWithProviders(<ArchivedRoutinesScreen />, { db });
    await measureLines(`archived-name-${c}-measure`, 1);
    await fireEvent(screen.getByTestId(`archived-open-${c}`), 'longPress');
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });
});
