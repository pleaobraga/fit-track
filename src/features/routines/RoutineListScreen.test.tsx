import { act, fireEvent, screen, within } from '@testing-library/react-native';

import { archiveRoutine } from '@/db/repositories/routines';
import { todayIsoDate } from '@/domain/dates';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { exerciseDraft, routineDraft, saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import RoutineListScreen from './RoutineListScreen';
import { notifyRoutinesChanged } from './useRoutines';
import { measureLines } from '@/testing/cutText';

const mockPush = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

beforeEach(() => mockPush.mockReset());

describe('RoutineListScreen', () => {
  it('shows variations, groups and the recurrence as defined', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderWithProviders(<RoutineListScreen />, { db });

    const card = within(screen.getByTestId(`routine-card-${id}`));
    expect(card.getByText('Ficha A')).toBeOnTheScreen();
    expect(card.getByText('A1')).toBeOnTheScreen();
    expect(card.getByText('A2')).toBeOnTheScreen();
    expect(card.getByText('Quadríceps')).toBeOnTheScreen();
    expect(card.getByText('Costas')).toBeOnTheScreen();
    expect(card.getByText('Bíceps')).toBeOnTheScreen();
    expect(card.getByText('a cada 4 dias')).toBeOnTheScreen();
  });

  it('shows the names as chips on the routine card, and B1 B2 for a routine without names', async () => {
    const db = seededDb();
    const base = routineDraft(db);
    const [a1, a2] = base.variations;
    if (!a1 || !a2) throw new Error('fixture without variations');
    const named = saveTestRoutine(db, {
      variations: [
        { ...a1, name: 'Foco peito' },
        { ...a2, name: 'Foco costas' },
      ],
    });
    const plain = saveTestRoutine(db, {
      name: 'Ficha B',
      variations: [
        { exercises: [exerciseDraft(db, 'Voador')] },
        { exercises: [exerciseDraft(db, 'Supino reto com halteres')] },
      ],
    });
    await renderWithProviders(<RoutineListScreen />, { db });

    const first = within(screen.getByTestId(`routine-card-${named}`));
    expect(first.getByText('Foco peito')).toBeOnTheScreen();
    expect(first.getByText('Foco costas')).toBeOnTheScreen();
    expect(first.queryByText('A1')).not.toBeOnTheScreen();
    const second = within(screen.getByTestId(`routine-card-${plain}`));
    expect(second.getByText('B1')).toBeOnTheScreen();
    expect(second.getByText('B2')).toBeOnTheScreen();
  });

  it('shows a routine with a single variation without variation chips', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, {
      name: 'Ficha C',
      variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
    });
    await renderWithProviders(<RoutineListScreen />, { db });

    const card = within(screen.getByTestId(`routine-card-${id}`));
    expect(card.getByText('Ficha C')).toBeOnTheScreen();
    expect(card.getByText('Peito')).toBeOnTheScreen();
    expect(card.queryByText('C')).not.toBeOnTheScreen();
  });

  it('uses the repeat icon for rest days and the calendar icon for weekdays', async () => {
    const db = seededDb();
    const rest = saveTestRoutine(db);
    const weekly = saveTestRoutine(db, {
      name: 'Ficha C',
      recurrence: { type: 'weekdays', weekdays: [4] },
    });
    await renderWithProviders(<RoutineListScreen />, { db });

    // The icons are hidden from accessibility, so the queries must look at hidden elements.
    const options = { includeHiddenElements: true };
    const restCard = within(screen.getByTestId(`routine-card-${rest}`));
    expect(restCard.getByTestId('recurrence-icon-repeat', options)).toBeOnTheScreen();
    expect(restCard.queryByTestId('recurrence-icon-calendar', options)).not.toBeOnTheScreen();
    const weeklyCard = within(screen.getByTestId(`routine-card-${weekly}`));
    expect(weeklyCard.getByText('toda quinta')).toBeOnTheScreen();
    expect(weeklyCard.getByTestId('recurrence-icon-calendar', options)).toBeOnTheScreen();
    expect(weeklyCard.queryByTestId('recurrence-icon-repeat', options)).not.toBeOnTheScreen();
  });

  it('does not show when the routine falls next', async () => {
    const db = seededDb();
    // Starting today with a rest-days rule: the routine falls today, and the card says nothing.
    saveTestRoutine(db, { startDate: todayIsoDate() });
    await renderWithProviders(<RoutineListScreen />, { db });

    expect(screen.getByText('a cada 4 dias')).toBeOnTheScreen();
    expect(
      screen.queryByText(/hoje|amanhã|segunda|terça|quarta|quinta|sexta|sábado|domingo/i),
    ).not.toBeOnTheScreen();
  });

  it('links to archived routines with their count', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    ['Ficha C', 'Ficha D'].forEach((name) => archiveRoutine(db, saveTestRoutine(db, { name })));
    await renderWithProviders(<RoutineListScreen />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Fichas arquivadas (2)' }));

    expect(mockPush).toHaveBeenCalledWith('/routines/archived');
    expect(screen.queryByText('Ficha C')).not.toBeOnTheScreen();
  });

  it('hides the archived link when no routine is archived', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    await renderWithProviders(<RoutineListScreen />, { db });

    expect(screen.queryByText(/Fichas arquivadas/)).not.toBeOnTheScreen();
  });

  it('opens a routine when its card is pressed', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderWithProviders(<RoutineListScreen />, { db });

    await fireEvent.press(screen.getByText('Ficha A'));

    expect(mockPush).toHaveBeenCalledWith(`/routines/${id}`);
  });

  it('opens the editor for a new routine from "Nova"', async () => {
    await renderWithProviders(<RoutineListScreen />, { db: seededDb() });

    await fireEvent.press(screen.getByRole('button', { name: 'Nova' }));

    expect(mockPush).toHaveBeenCalledWith('/routines/new');
    expect(screen.queryByRole('button', { name: 'Nova ficha' })).not.toBeOnTheScreen();
  });

  it('opens the places from the "Locais" button beside "Nova"', async () => {
    await renderWithProviders(<RoutineListScreen />, { db: seededDb() });

    await fireEvent.press(screen.getByRole('button', { name: 'Locais' }));

    expect(mockPush).toHaveBeenCalledWith('/places');
  });

  it('says there are no routines yet', async () => {
    await renderWithProviders(<RoutineListScreen />, { db: seededDb() });

    expect(screen.getByText('Fichas')).toBeOnTheScreen();
    expect(screen.getByText('Você ainda não tem fichas.')).toBeOnTheScreen();
  });

  it('still links to the archived routines when none is active', async () => {
    const db = seededDb();
    archiveRoutine(db, saveTestRoutine(db));
    await renderWithProviders(<RoutineListScreen />, { db });

    expect(screen.getByText('Você ainda não tem fichas.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Fichas arquivadas (1)' })).toBeOnTheScreen();
  });

  it('reads the routines again when told they changed', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderWithProviders(<RoutineListScreen />, { db });
    expect(screen.getByText('Ficha A')).toBeOnTheScreen();

    archiveRoutine(db, id);
    await act(async () => notifyRoutinesChanged());

    expect(screen.queryByText('Ficha A')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Fichas arquivadas (1)' })).toBeOnTheScreen();
  });

  it('gives the routine name up to two lines (mockup 219)', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderWithProviders(<RoutineListScreen />, { db });
    const card = within(screen.getByTestId(`routine-card-${id}`));
    expect(card.getByText('Ficha A')).toHaveProp('numberOfLines', 2);
  });

  it('opens the whole name on a long press when it is cut (mockup 223)', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderWithProviders(<RoutineListScreen />, { db });
    await measureLines(`routine-name-${id}-measure`, 3);
    await fireEvent(screen.getByTestId(`routine-card-${id}`), 'longPress');
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
  });

  it('does nothing on a long press when the name is not cut (mockup 223)', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    await renderWithProviders(<RoutineListScreen />, { db });
    await measureLines(`routine-name-${id}-measure`, 1);
    await fireEvent(screen.getByTestId(`routine-card-${id}`), 'longPress');
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });
});
