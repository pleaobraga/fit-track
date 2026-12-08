import { act, fireEvent, screen } from '@testing-library/react-native';

import { createPlace, setWorkoutPlace } from '@/db/repositories/places';
import { deleteWorkout, finishWorkout } from '@/db/repositories/workoutLifecycle';
import { completeSet, getWorkout } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { launchTestPastWorkout, startTestWorkout } from '@/testing/workoutFixtures';

import IncompleteWorkoutsScreen from './IncompleteWorkoutsScreen';
import { notifyWorkoutsChanged } from './useWorkout';
import { measureLines } from '@/testing/cutText';

const mockPush = jest.fn();
const mockBack = jest.fn();
// Whether the screen is the one in front, and who is told when that changes.
let mockFocused = true;
const mockFocusListeners = new Set<(focused: boolean) => void>();
function setScreenFocus(focused: boolean) {
  mockFocused = focused;
  mockFocusListeners.forEach((listener) => listener(focused));
}
jest.mock('expo-router', () => {
  const { useEffect, useState } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush, back: mockBack }),
    // Runs the effect while the screen is focused and cleans it up when it loses focus.
    useFocusEffect: (effect: () => void | (() => void)) => {
      const [focused, setFocused] = useState(mockFocused);
      useEffect(() => {
        mockFocusListeners.add(setFocused);
        return () => {
          mockFocusListeners.delete(setFocused);
        };
      }, []);
      useEffect(() => (focused ? effect() : undefined), [effect, focused]);
    },
  };
});

beforeEach(() => {
  mockPush.mockReset();
  mockBack.mockReset();
  mockFocused = true;
});

const minute = 60_000;

/** A workout of the routine started at `startedAt` with its first set done 36 minutes later, ended. */
function incompleteWorkout(db: Db, routineId: string, variationIndex: number, startedAt: Date) {
  const at = startedAt.getTime();
  const id = startTestWorkout(db, { routineId, variationIndex, now: at });
  const [set] = (getWorkout(db, id)?.exercises ?? []).flatMap((item) => item.sets);
  if (!set) throw new Error('No set');
  completeSet(db, set.id, { kind: set.kind, loadGrams: 50_000, reps: 10 }, at + 36 * minute);
  finishWorkout(db, id);
  return id;
}

describe('IncompleteWorkoutsScreen', () => {
  it('lists the incomplete workouts with day and times, and opens the one pressed', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const older = incompleteWorkout(db, routineId, 1, new Date(2026, 10, 25, 19, 2));
    const newer = incompleteWorkout(db, routineId, 0, new Date(2026, 10, 27, 18, 5));
    await renderWithProviders(<IncompleteWorkoutsScreen />, { db });

    expect(screen.getByText('Treinos não concluídos')).toBeOnTheScreen();
    expect(screen.getAllByText('Ficha A')).toHaveLength(2);
    expect(screen.getByText('A1')).toBeOnTheScreen();
    expect(screen.getByText('sexta, 27/11, 18:05 – 18:41')).toBeOnTheScreen();
    expect(screen.getByText('A2')).toBeOnTheScreen();
    expect(screen.getByText('quarta, 25/11, 19:02 – 19:38')).toBeOnTheScreen();
    // Newest first.
    const rows = screen.getAllByTestId(/^incomplete-row-/);
    expect(rows.map((row) => row.props.testID)).toEqual([
      `incomplete-row-${newer}`,
      `incomplete-row-${older}`,
    ]);

    await fireEvent.press(screen.getByTestId(`incomplete-row-${older}`));

    expect(mockPush).toHaveBeenCalledWith(`/workout/${older}`);
  });

  it('adds the place to the day line of a workout that had one, and only to that one', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const placed = incompleteWorkout(db, routineId, 0, new Date(2026, 10, 27, 18, 5));
    incompleteWorkout(db, routineId, 1, new Date(2026, 10, 25, 19, 2));
    setWorkoutPlace(db, placed, createPlace(db, 'Smart Fit Centro').id);
    await renderWithProviders(<IncompleteWorkoutsScreen />, { db });

    expect(screen.getByText('sexta, 27/11, 18:05 – 18:41 · Smart Fit Centro')).toBeOnTheScreen();
    expect(screen.getByText('quarta, 25/11, 19:02 – 19:38')).toBeOnTheScreen();
  });

  it('adds the place after "horário não informado" for a launched workout that had one', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = launchTestPastWorkout(db, { routineId, date: '2026-11-25', today: '2026-11-30' });
    setWorkoutPlace(db, id, createPlace(db, 'Bluefit Savassi').id);
    await renderWithProviders(<IncompleteWorkoutsScreen />, { db });

    expect(
      screen.getByText('quarta, 25/11, horário não informado · Bluefit Savassi'),
    ).toBeOnTheScreen();
  });

  it('keeps the day line of a workout with a 40-character place on one line', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = incompleteWorkout(db, routineId, 0, new Date(2026, 10, 27, 18, 5));
    const name = 'Academia do Bairro Alto da Boa Vista 24h';
    setWorkoutPlace(db, id, createPlace(db, name).id);
    await renderWithProviders(<IncompleteWorkoutsScreen />, { db });

    expect(name).toHaveLength(40);
    const line = screen.getByText(`sexta, 27/11, 18:05 – 18:41 · ${name}`);
    expect(line.props.numberOfLines).toBe(1);
  });

  it('lets the day line of a workout without a place wrap, as before places existed', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    launchTestPastWorkout(db, { routineId, date: '2026-11-25', today: '2026-11-30' });
    incompleteWorkout(db, routineId, 1, new Date(2026, 10, 27, 18, 5));
    await renderWithProviders(<IncompleteWorkoutsScreen />, { db });

    expect(
      screen.getByText('quarta, 25/11, horário não informado').props.numberOfLines,
    ).toBeUndefined();
    expect(screen.getByText('sexta, 27/11, 18:05 – 18:41').props.numberOfLines).toBeUndefined();
  });

  it('says the time was not informed for a launched workout, and shows the times of the others', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    incompleteWorkout(db, routineId, 0, new Date(2026, 10, 27, 18, 5));
    launchTestPastWorkout(db, { routineId, date: '2026-11-25', today: '2026-11-30' });
    await renderWithProviders(<IncompleteWorkoutsScreen />, { db });

    expect(screen.getByText('sexta, 27/11, 18:05 – 18:41')).toBeOnTheScreen();
    expect(screen.getByText('quarta, 25/11, horário não informado')).toBeOnTheScreen();
    expect(screen.queryByText(/12:00/)).not.toBeOnTheScreen();
  });

  it('goes back from the bar', async () => {
    const db = seededDb();
    incompleteWorkout(db, saveTestRoutine(db), 0, new Date(2026, 10, 27, 18, 5));
    await renderWithProviders(<IncompleteWorkoutsScreen />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('goes back by itself when the list becomes empty', async () => {
    const db = seededDb();
    const id = incompleteWorkout(db, saveTestRoutine(db), 0, new Date(2026, 10, 27, 18, 5));
    await renderWithProviders(<IncompleteWorkoutsScreen />, { db });
    expect(mockBack).not.toHaveBeenCalled();

    deleteWorkout(db, id);
    await act(async () => notifyWorkoutsChanged());

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('does not go back by itself while another screen is in front of it', async () => {
    const db = seededDb();
    const id = incompleteWorkout(db, saveTestRoutine(db), 0, new Date(2026, 10, 27, 18, 5));
    await renderWithProviders(<IncompleteWorkoutsScreen />, { db });

    // The last row was opened and its workout continued: the exercise screen is now on top.
    await act(async () => setScreenFocus(false));
    deleteWorkout(db, id);
    await act(async () => notifyWorkoutsChanged());

    expect(mockBack).not.toHaveBeenCalled();
  });

  it('goes back when it is in front again and the list is empty', async () => {
    const db = seededDb();
    const id = incompleteWorkout(db, saveTestRoutine(db), 0, new Date(2026, 10, 27, 18, 5));
    await renderWithProviders(<IncompleteWorkoutsScreen />, { db });
    await act(async () => setScreenFocus(false));
    deleteWorkout(db, id);
    await act(async () => notifyWorkoutsChanged());
    expect(mockBack).not.toHaveBeenCalled();

    await act(async () => setScreenFocus(true));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('opens the whole name on a long press of a row whose name is cut (mockup 223)', async () => {
    const db = seededDb();
    const id = incompleteWorkout(db, saveTestRoutine(db), 0, new Date(2026, 10, 27, 18, 5));
    await renderWithProviders(<IncompleteWorkoutsScreen />, { db });
    await measureLines(`incomplete-title-${id}-measure`, 2);
    await fireEvent(screen.getByTestId(`incomplete-row-${id}`), 'longPress');
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('does nothing on a long press of a row whose name is whole (mockup 223)', async () => {
    const db = seededDb();
    const id = incompleteWorkout(db, saveTestRoutine(db), 0, new Date(2026, 10, 27, 18, 5));
    await renderWithProviders(<IncompleteWorkoutsScreen />, { db });
    await measureLines(`incomplete-title-${id}-measure`, 1);
    await fireEvent(screen.getByTestId(`incomplete-row-${id}`), 'longPress');
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });
});
