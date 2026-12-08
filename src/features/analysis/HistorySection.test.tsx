import { act, fireEvent, screen, within } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';

import { saveExercise } from '@/db/repositories/exercises';
import { createPlace, setWorkoutPlace } from '@/db/repositories/places';
import * as workoutQueries from '@/db/repositories/workoutQueries';
import { setWorkoutTimes } from '@/db/repositories/pastWorkouts';
import { markWorkoutCompleted } from '@/db/repositories/workoutLifecycle';
import type { Db } from '@/db/types';
import { listErrors } from '@/errors/errorLog';
import { finishTestWorkout } from '@/testing/analysisFixtures';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { launchTestPastWorkout } from '@/testing/workoutFixtures';

import { notifyWorkoutsChanged } from '../workout/useWorkout';
import { HistorySection } from './HistorySection';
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
afterEach(() => jest.restoreAllMocks());

const MINUTE = 60_000;

/** Fixes when the workout started and ended, so its duration does not depend on the real clock. */
function withTimes(db: Db, id: string, start: Date, minutes: number): string {
  setWorkoutTimes(db, id, {
    startedAt: start.getTime(),
    endedAt: start.getTime() + minutes * MINUTE,
  });
  return id;
}

/** "Ficha A, variação A2": every set done, so it ends completed. Work: 1.600 kg. */
function completedWorkout(db: Db, routineId: string, start: Date, minutes: number): string {
  const id = finishTestWorkout(db, {
    routineId,
    variationIndex: 1,
    start,
    done: [
      {
        exercise: 'Agachamento livre',
        sets: [
          { kind: 'warmup', loadGrams: 20_000, reps: 12 },
          { kind: 'work', loadGrams: 80_000, reps: 10 },
          { kind: 'work', loadGrams: 80_000, reps: 10 },
        ],
      },
    ],
  });
  return withTimes(db, id, start, minutes);
}

/** "Ficha A, variação A1": one set of the first exercise only, so it ends incomplete. Work: 1.000 kg. */
function incompleteWorkout(db: Db, routineId: string, start: Date, minutes: number): string {
  const id = finishTestWorkout(db, {
    routineId,
    start,
    done: [{ exercise: 'Leg press 45°', sets: [{ kind: 'work', loadGrams: 100_000, reps: 10 }] }],
  });
  return withTimes(db, id, start, minutes);
}

function rowIds(): string[] {
  return screen
    .getAllByTestId(/^history-row-/)
    .map((row) => String(row.props.testID).replace('history-row-', ''));
}

/** Three workouts over two months: 28/11 completed, 27/11 incomplete, 30/10 completed. */
function threeWorkouts() {
  const db = seededDb();
  const routineId = saveTestRoutine(db);
  const october = completedWorkout(db, routineId, new Date(2026, 9, 30, 7, 0), 46);
  const incomplete = incompleteWorkout(db, routineId, new Date(2026, 10, 27, 18, 0), 36);
  const completed = completedWorkout(db, routineId, new Date(2026, 10, 28, 18, 20), 42);
  return { db, routineId, october, incomplete, completed };
}

describe('HistorySection', () => {
  it('groups the workouts by month, newest first, with day, title, duration and work', async () => {
    const { db, october, incomplete, completed } = threeWorkouts();
    await renderWithProviders(<HistorySection />, { db });

    expect(rowIds()).toEqual([completed, incomplete, october]);
    const months = screen.getAllByText(/ de 2026$/).map((node) => node.props.children);
    expect(months).toEqual(['novembro de 2026', 'outubro de 2026']);
    // Shown in capitals (mockup 165, D31).
    expect(screen.getByText('novembro de 2026')).toHaveStyle({ textTransform: 'uppercase' });

    const row = within(screen.getByTestId(`history-row-${completed}`));
    expect(row.getByText('28')).toBeOnTheScreen();
    expect(row.getByText('sáb')).toBeOnTheScreen();
    expect(row.getByText('Ficha A')).toBeOnTheScreen();
    expect(row.getByText('A2')).toBeOnTheScreen();
    expect(row.getByText('42 min')).toBeOnTheScreen();
    expect(row.getByText('1.600 kg')).toBeOnTheScreen();
    expect(row.getByText('trabalho')).toBeOnTheScreen();
    expect(row.queryByText('não concluído')).not.toBeOnTheScreen();

    const older = within(screen.getByTestId(`history-row-${october}`));
    expect(older.getByText('30')).toBeOnTheScreen();
    expect(older.getByText('sex')).toBeOnTheScreen();
    expect(older.getByText('46 min')).toBeOnTheScreen();
  });

  it('shows the place in the row of a workout that had one, and nothing in the others', async () => {
    const { db, incomplete, completed } = threeWorkouts();
    const place = createPlace(db, 'Smart Fit Centro');
    setWorkoutPlace(db, completed, place.id);
    setWorkoutPlace(db, incomplete, place.id);
    await renderWithProviders(<HistorySection />, { db });

    const row = within(screen.getByTestId(`history-row-${completed}`));
    expect(row.getByLabelText('Local: Smart Fit Centro')).toBeOnTheScreen();
    expect(row.getByText('42 min')).toBeOnTheScreen();
    // The place sits beside "não concluído".
    const open = within(screen.getByTestId(`history-row-${incomplete}`));
    expect(open.getByLabelText('Local: Smart Fit Centro')).toBeOnTheScreen();
    expect(open.getByText('não concluído')).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/^Local:/)).toHaveLength(2);
  });

  it('shows no place line, and no line under the title, when no workout has a place', async () => {
    const { db } = threeWorkouts();
    await renderWithProviders(<HistorySection />, { db });

    expect(screen.queryByLabelText(/^Local:/)).not.toBeOnTheScreen();
  });

  it('draws no row under the title of a completed workout with unknown times and no place', async () => {
    const { db, routineId } = threeWorkouts();
    const spy = jest.spyOn(Date, 'now').mockReturnValue(new Date(2026, 11, 1, 12).getTime());
    const launched = launchTestPastWorkout(db, {
      routineId,
      date: '2026-11-20',
      today: '2026-12-01',
    });
    spy.mockRestore();
    markWorkoutCompleted(db, launched);
    await renderWithProviders(<HistorySection />, { db });

    const row = screen.getByTestId(`history-row-${launched}`);
    // The title's column holds the title (RoutineTitle) and nothing else: the row under it is not even drawn.
    const column = within(row).getByText('Ficha A').parent?.parent;
    expect(React.Children.toArray(column?.props.children)).toHaveLength(1);
    expect(within(row).queryByText('não concluído')).not.toBeOnTheScreen();
    expect(within(row).queryByLabelText(/^Local:/)).not.toBeOnTheScreen();
    expect(within(row).queryByText(/min$/)).not.toBeOnTheScreen();
  });

  it('lets the row under the title wrap, with a gap between its lines', async () => {
    const { db, incomplete } = threeWorkouts();
    setWorkoutPlace(db, incomplete, createPlace(db, 'Smart Fit Centro').id);
    await renderWithProviders(<HistorySection />, { db });

    const place = within(screen.getByTestId(`history-row-${incomplete}`)).getByLabelText(
      'Local: Smart Fit Centro',
    );
    // The place's parent is the meta row.
    const meta = StyleSheet.flatten(place.parent?.props.style);
    expect(meta.flexWrap).toBe('wrap');
    expect(meta.columnGap).toBe(10);
    expect(meta.rowGap).toBe(2);
  });

  it('marks an incomplete workout and shows no duration for one without times', async () => {
    const { db, routineId, incomplete, completed } = threeWorkouts();
    const spy = jest.spyOn(Date, 'now').mockReturnValue(new Date(2026, 11, 1, 12).getTime());
    const launched = launchTestPastWorkout(db, {
      routineId,
      date: '2026-11-20',
      today: '2026-12-01',
    });
    spy.mockRestore();
    await renderWithProviders(<HistorySection />, { db });

    const marked = within(screen.getByTestId(`history-row-${incomplete}`));
    expect(marked.getByText('36 min')).toBeOnTheScreen();
    expect(marked.getByText('não concluído')).toBeOnTheScreen();
    expect(marked.getByText('1.000 kg')).toBeOnTheScreen();

    const noTimes = within(screen.getByTestId(`history-row-${launched}`));
    expect(noTimes.getByText('não concluído')).toBeOnTheScreen();
    expect(noTimes.queryByText(/min$/)).not.toBeOnTheScreen();

    const done = within(screen.getByTestId(`history-row-${completed}`));
    expect(done.queryByText('não concluído')).not.toBeOnTheScreen();
  });

  it('filters completed and incomplete workouts', async () => {
    const { db, october, incomplete, completed } = threeWorkouts();
    await renderWithProviders(<HistorySection />, { db });
    expect(screen.getByRole('button', { name: 'Todos' })).toBeSelected();

    await fireEvent.press(screen.getByRole('button', { name: 'Concluídos' }));
    expect(rowIds()).toEqual([completed, october]);
    expect(screen.getByRole('button', { name: 'Concluídos' })).toBeSelected();

    await fireEvent.press(screen.getByRole('button', { name: 'Não concluídos' }));
    expect(rowIds()).toEqual([incomplete]);
    // The month with nothing left to show loses its title.
    expect(screen.queryByText('outubro de 2026')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Todos' }));
    expect(rowIds()).toEqual([completed, incomplete, october]);
  });

  it('opens the analysis of the pressed workout', async () => {
    const { db, incomplete } = threeWorkouts();
    await renderWithProviders(<HistorySection />, { db });

    await fireEvent.press(screen.getByTestId(`history-row-${incomplete}`));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(`/analysis/workout/${incomplete}`);
  });

  it('shows the empty state without workouts, and its own text for an empty filter', async () => {
    await renderWithProviders(<HistorySection />);
    expect(screen.getByText('Nenhum treino por aqui ainda')).toBeOnTheScreen();
    expect(screen.getByText('Os treinos aparecem aqui depois de encerrados.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Não concluídos' }));
    expect(screen.getByText('Nenhum treino não concluído')).toBeOnTheScreen();
    expect(screen.queryByText('Nenhum treino por aqui ainda')).not.toBeOnTheScreen();
    expect(
      screen.queryByText('Os treinos aparecem aqui depois de encerrados.'),
    ).not.toBeOnTheScreen();
  });

  it('says there is no completed workout when only incomplete ones exist', async () => {
    const db = seededDb();
    incompleteWorkout(db, saveTestRoutine(db), new Date(2026, 10, 27, 18, 0), 36);
    await renderWithProviders(<HistorySection />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Concluídos' }));

    expect(screen.getByText('Nenhum treino concluído')).toBeOnTheScreen();
    expect(
      screen.queryByText('Os treinos aparecem aqui depois de encerrados.'),
    ).not.toBeOnTheScreen();
  });

  it('reads the history once when it opens, and filters it without reading again', async () => {
    const { db } = threeWorkouts();
    const read = jest.spyOn(workoutQueries, 'listWorkoutHistory');
    await renderWithProviders(<HistorySection />, { db });
    expect(read).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledWith(db, 'all');

    await fireEvent.press(screen.getByRole('button', { name: 'Concluídos' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Não concluídos' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Todos' }));

    expect(read).toHaveBeenCalledTimes(1);
  });

  it('keeps the filter it is given, and tells when the person changes it', async () => {
    const { db, incomplete } = threeWorkouts();
    const onFilterChange = jest.fn();
    await renderWithProviders(
      <HistorySection filter="incomplete" onFilterChange={onFilterChange} />,
      {
        db,
      },
    );

    expect(rowIds()).toEqual([incomplete]);
    expect(screen.getByRole('button', { name: 'Não concluídos' })).toBeSelected();

    await fireEvent.press(screen.getByRole('button', { name: 'Concluídos' }));
    expect(onFilterChange).toHaveBeenCalledWith('completed');
  });

  it('keeps a very long title to two lines and the work beside it', async () => {
    const db = seededDb();
    const name = 'Ficha de hipertrofia com foco em ombros, costas e braços para o segundo semestre';
    const routineId = saveTestRoutine(db, { name });
    const id = incompleteWorkout(db, routineId, new Date(2026, 10, 27, 18, 0), 36);
    await renderWithProviders(<HistorySection />, { db });

    const row = within(screen.getByTestId(`history-row-${id}`));
    expect(row.getByText(new RegExp(`^${name}`)).props.numberOfLines).toBe(2);
    expect(row.getByText('1.000 kg')).toBeOnTheScreen();
    expect(row.getByText('trabalho')).toBeOnTheScreen();
  });

  it('shows 0 kg for a workout with only timed sets', async () => {
    const db = seededDb();
    const prancha = saveExercise(db, {
      name: 'Prancha',
      group: { newName: 'Abdômen' },
      measure: 'time',
    }).id;
    const routineId = saveTestRoutine(db, {
      variations: [
        {
          exercises: [
            {
              exerciseId: prancha,
              exerciseName: 'Prancha',
              groupName: 'Abdômen',
              measure: 'time',
              sets: [{ kind: 'work', loadGrams: 0, reps: null, seconds: 45 }],
            },
          ],
        },
      ],
    });
    const id = finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 10, 24, 18),
      done: [
        {
          exercise: 'Prancha',
          sets: [{ kind: 'work', measure: 'time', loadGrams: 0, seconds: 45 }],
        },
      ],
    });
    await renderWithProviders(<HistorySection />, { db });

    const row = within(screen.getByTestId(`history-row-${id}`));
    expect(row.getByText('0 kg')).toBeOnTheScreen();
    expect(row.getByText('trabalho')).toBeOnTheScreen();
  });

  it('lets the chips wrap onto a second line', async () => {
    await renderWithProviders(<HistorySection />);

    const chips = screen.getByRole('button', { name: 'Todos' }).parent;
    expect(StyleSheet.flatten(chips?.props.style).flexWrap).toBe('wrap');
  });

  it('reads again when a workout changes', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderWithProviders(<HistorySection />, { db });
    expect(screen.getByText('Nenhum treino por aqui ainda')).toBeOnTheScreen();

    const id = completedWorkout(db, routineId, new Date(2026, 10, 28, 18, 20), 42);
    await act(async () => notifyWorkoutsChanged());

    expect(screen.getByTestId(`history-row-${id}`)).toBeOnTheScreen();
    expect(screen.queryByText('Nenhum treino por aqui ainda')).not.toBeOnTheScreen();
  });

  it('reports a failed read and leaves the list empty', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(workoutQueries, 'listWorkoutHistory').mockImplementation(() => {
      throw new Error('disk full');
    });
    const { db } = await renderWithProviders(<HistorySection />);

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(listErrors(db)[0]).toMatchObject({
      message: 'disk full',
      screen: 'Análises',
      action: 'carregar histórico',
    });
    expect(screen.getByText('Nenhum treino por aqui ainda')).toBeOnTheScreen();
  });

  it('opens the whole name on a long press of a row whose name is cut (mockup 223)', async () => {
    const { db, completed } = threeWorkouts();
    await renderWithProviders(<HistorySection />, { db });
    await measureLines(`history-title-${completed}-measure`, 3);
    await fireEvent(screen.getByTestId(`history-row-${completed}`), 'longPress');
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
  });

  it('does nothing on a long press of a row whose name is whole (mockup 223)', async () => {
    const { db, completed } = threeWorkouts();
    await renderWithProviders(<HistorySection />, { db });
    await measureLines(`history-title-${completed}-measure`, 1);
    await fireEvent(screen.getByTestId(`history-row-${completed}`), 'longPress');
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });
});
