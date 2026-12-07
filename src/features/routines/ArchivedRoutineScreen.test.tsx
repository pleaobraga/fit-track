import { act, fireEvent, screen, within } from '@testing-library/react-native';

import { archiveRoutine, listRoutines } from '@/db/repositories/routines';
import type { Db } from '@/db/types';
import { listErrors } from '@/errors/errorLog';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { colors } from '@/theme/tokens';
import {
  exerciseDraft,
  exerciseId,
  routineDraft,
  saveTestRoutine,
  seededDb,
} from '@/testing/routineFixtures';

import ArchivedRoutineScreen from './ArchivedRoutineScreen';
import * as routinesHook from './useRoutines';

const mockBack = jest.fn();
let mockParams: { id?: string } = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));

// The set drawings and the icons are hidden from screen readers (the text says the same), so
// queries for them must look at hidden elements too.
const hidden = { includeHiddenElements: true };

beforeEach(() => {
  mockBack.mockReset();
  mockParams = {};
});

afterEach(() => jest.restoreAllMocks());

function archivedRoutine(overrides: Parameters<typeof saveTestRoutine>[1] = {}) {
  const db = seededDb();
  const id = saveTestRoutine(db, { restSeconds: 90, ...overrides });
  archiveRoutine(db, id);
  mockParams = { id };
  return { db, id };
}

function rowOf(db: Db, name: string) {
  return within(screen.getByTestId(`exercise-row-${exerciseId(db, name)}`));
}

describe('ArchivedRoutineScreen', () => {
  it('shows an archived routine read-only: rule, rest, variations and exercises', async () => {
    const { db } = archivedRoutine();
    await renderWithProviders(<ArchivedRoutineScreen />, { db });

    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('arquivada')).toBeOnTheScreen();
    expect(screen.getByText('a cada 4 dias')).toBeOnTheScreen();
    expect(screen.getByTestId('recurrence-icon-rest_days', hidden)).toBeOnTheScreen();
    expect(screen.getByText('descanso de 1 min 30 s')).toBeOnTheScreen();

    // Two variations: the tabs are there and A1 is the one open.
    expect(screen.getByRole('button', { name: 'A1' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'A2' })).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^exercise-row-/)).toHaveLength(4);
    const legPress = rowOf(db, 'Leg press 45°');
    expect(legPress.getByText('Quadríceps')).toBeOnTheScreen();
    expect(legPress.getByText('1 aquec. + 2 trab.')).toBeOnTheScreen();
    expect(legPress.getAllByTestId('mini-plate', hidden)).toHaveLength(3);
    expect(screen.queryByText('Agachamento livre')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'A2' }));

    expect(screen.getAllByTestId(/^exercise-row-/)).toHaveLength(1);
    expect(rowOf(db, 'Agachamento livre').getByText('Quadríceps')).toBeOnTheScreen();
    expect(screen.queryByText('Leg press 45°')).not.toBeOnTheScreen();
  });

  describe('the look of mockup 171', () => {
    it('titles the bar "Ficha arquivada" with a bordered "Reativar", and shows the whole name below', async () => {
      const { db } = archivedRoutine();
      await renderWithProviders(<ArchivedRoutineScreen />, { db });

      expect(screen.getByText('Ficha arquivada')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Reativar' })).toHaveStyle({
        minHeight: 44,
        borderWidth: 1,
        borderColor: colors.line2,
        backgroundColor: colors.surface1,
      });
      expect(screen.getByText('Ficha A')).not.toHaveProp('numberOfLines', 1);
      expect(screen.getByText('arquivada')).toBeOnTheScreen();
    });

    it('puts the rules in a bordered block and each exercise in a card', async () => {
      const { db } = archivedRoutine();
      await renderWithProviders(<ArchivedRoutineScreen />, { db });

      const rules = screen.getByTestId('archived-rules');
      expect(rules).toHaveStyle({ backgroundColor: colors.surface1, borderColor: colors.line1 });
      expect(within(rules).getByText('a cada 4 dias')).toBeOnTheScreen();
      expect(within(rules).getByText('descanso de 1 min 30 s')).toBeOnTheScreen();
      expect(screen.getByTestId(`exercise-row-${exerciseId(db, 'Leg press 45°')}`)).toHaveStyle({
        backgroundColor: colors.surface1,
        borderColor: colors.line1,
      });
    });

    it('labels the exercises of the open variation, or of the routine when it has one', async () => {
      const { db } = archivedRoutine();
      const { unmount } = await renderWithProviders(<ArchivedRoutineScreen />, { db });
      expect(screen.getByText('EXERCÍCIOS DA VARIAÇÃO A1')).toBeOnTheScreen();
      await unmount();

      const one = seededDb();
      const id = saveTestRoutine(one, {
        variations: [{ exercises: [exerciseDraft(one, 'Voador')] }],
      });
      archiveRoutine(one, id);
      mockParams = { id };
      await renderWithProviders(<ArchivedRoutineScreen />, { db: one });
      expect(screen.getByText('EXERCÍCIOS DA FICHA')).toBeOnTheScreen();
    });
  });

  it('shows the names on the tabs of an archived routine', async () => {
    const db = seededDb();
    const base = routineDraft(db);
    const [a1, a2] = base.variations;
    if (!a1 || !a2) throw new Error('fixture without variations');
    const id = saveTestRoutine(db, {
      variations: [
        { ...a1, name: 'Foco peito' },
        { ...a2, name: 'Foco costas' },
      ],
    });
    archiveRoutine(db, id);
    mockParams = { id };
    await renderWithProviders(<ArchivedRoutineScreen />, { db });

    expect(screen.getByRole('button', { name: 'Foco peito' })).toBeSelected();
    expect(screen.queryByRole('button', { name: 'A1' })).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Foco costas' }));
    expect(screen.getAllByTestId(/^exercise-row-/)).toHaveLength(1);
    expect(rowOf(db, 'Agachamento livre').getByText('Quadríceps')).toBeOnTheScreen();
  });

  it('says the rest is not defined, shows weekdays with their own icon and no tabs for one variation', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, {
      restSeconds: null,
      recurrence: { type: 'weekdays', weekdays: [1, 3, 5] },
      variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
    });
    archiveRoutine(db, id);
    mockParams = { id };
    await renderWithProviders(<ArchivedRoutineScreen />, { db });

    expect(screen.getByText('toda seg, qua e sex')).toBeOnTheScreen();
    expect(screen.getByTestId('recurrence-icon-weekdays', hidden)).toBeOnTheScreen();
    expect(screen.getByText('descanso não definido')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'A1' })).not.toBeOnTheScreen();
    expect(screen.getAllByTestId(/^exercise-row-/)).toHaveLength(1);
  });

  it('has nothing to edit: no save, no add, no remove', async () => {
    const { db } = archivedRoutine();
    await renderWithProviders(<ArchivedRoutineScreen />, { db });

    // The only buttons are the way back, the variation tabs and the reactivation.
    const buttons = screen
      .getAllByRole('button')
      .map(
        (button) => button.props.accessibilityLabel ?? within(button).getByText(/./).props.children,
      );
    expect(buttons).toEqual(['Voltar', 'Reativar', 'A1', 'A2']);
    expect(screen.queryByText('Salvar')).not.toBeOnTheScreen();
    expect(screen.queryByText(/Adicionar/)).not.toBeOnTheScreen();
    expect(screen.queryByText(/Remover/)).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Duplicar variação')).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Mais opções')).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/Arrastar/)).not.toBeOnTheScreen();
  });

  it('reactivates the routine and goes back', async () => {
    const { db, id } = archivedRoutine();
    await renderWithProviders(<ArchivedRoutineScreen />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Reativar' }));

    expect(listRoutines(db).map((item) => item.id)).toContain(id);
    expect(listRoutines(db, { archived: true })).toHaveLength(0);
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Ficha A reativada')).toBeOnTheScreen();
  });

  it('reactivates once when "Reativar" is pressed twice', async () => {
    const { db } = archivedRoutine();
    await renderWithProviders(<ArchivedRoutineScreen />, { db });
    const update = jest.spyOn(db, 'update');
    const button = screen.getByRole('button', { name: 'Reativar' });

    await act(async () => {
      await fireEvent.press(button);
      await fireEvent.press(button);
    });

    expect(update).toHaveBeenCalledTimes(1);
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText('Ficha A reativada')).toHaveLength(1);
  });

  it('reports a failed reactivation as an error and a successful one with its toast', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { db, id } = archivedRoutine();
    await renderWithProviders(<ArchivedRoutineScreen />, { db });
    // Only the first write fails: recording the error in the log goes through the database too.
    jest.spyOn(db, 'update').mockImplementationOnce(() => {
      throw new Error('disk full');
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Reativar' }));

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(listErrors(db)[0]?.message).toBe('disk full');
    expect(listRoutines(db, { archived: true }).map((item) => item.id)).toEqual([id]);
    expect(listErrors(db)[0]).toMatchObject({ action: 'reativar ficha' });
    expect(mockBack).not.toHaveBeenCalled();
    expect(screen.queryByText('Ficha A reativada')).not.toBeOnTheScreen();

    // The guard of the double press went back down: the next press reactivates.
    await fireEvent.press(screen.getByRole('button', { name: 'Reativar' }));
    expect(listRoutines(db).map((item) => item.id)).toContain(id);
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Ficha A reativada')).toBeOnTheScreen();
    consoleError.mockRestore();
  });

  it('keeps the guard once the routine is reactivated, even if telling the other screens fails', async () => {
    const { db, id } = archivedRoutine();
    await renderWithProviders(<ArchivedRoutineScreen />, { db });
    jest.spyOn(routinesHook, 'notifyRoutinesChanged').mockImplementationOnce(() => {
      throw new Error('listener failed');
    });
    const update = jest.spyOn(db, 'update');
    const button = screen.getByRole('button', { name: 'Reativar' });

    await expect(fireEvent.press(button)).rejects.toThrow('listener failed');
    await fireEvent.press(button);

    expect(listRoutines(db).map((item) => item.id)).toContain(id);
    expect(update).toHaveBeenCalledTimes(1);
    expect(listErrors(db)).toHaveLength(0);
    expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
  });

  it('reports a routine that does not exist and closes', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockParams = { id: 'missing' };
    const { db } = await renderWithProviders(<ArchivedRoutineScreen />, { db: seededDb() });

    expect(listErrors(db)[0]?.message).toBe('Routine not found: missing');
    expect(mockBack).toHaveBeenCalledTimes(1);
    consoleError.mockRestore();
  });

  it('goes back', async () => {
    const { db } = archivedRoutine();
    await renderWithProviders(<ArchivedRoutineScreen />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});
