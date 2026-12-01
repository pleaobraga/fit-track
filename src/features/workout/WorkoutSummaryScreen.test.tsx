import { act, fireEvent, screen, within } from '@testing-library/react-native';

import {
  completeSet,
  getWorkout,
  replaceWorkoutExercise,
  setCurrentPosition,
  setExerciseSkipped,
} from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { formatTime } from '@/domain/dates';
import { formatClock } from '@/domain/workouts/estimate';
import { deliverPickedIds } from '@/features/exercises/pickerResult';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { exerciseId, seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';
import { colors } from '@/theme/tokens';

import { useWorkout } from './useWorkout';
import WorkoutSummaryScreen from './WorkoutSummaryScreen';

const mockPush = jest.fn();
const mockDismissAll = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush, dismissAll: mockDismissAll }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

beforeEach(() => {
  mockPush.mockReset();
  mockDismissAll.mockReset();
});

const NAMES = [
  'Leg press 45°',
  'Remada curvada com barra',
  'Puxada alta pela frente',
  'Rosca direta com barra',
];

function Harness({ workoutId }: { workoutId: string }) {
  const { workout } = useWorkout(workoutId);
  return workout === null ? null : <WorkoutSummaryScreen workout={workout} />;
}

async function renderSummary(opts: { now?: number; prepare?: (db: Db, id: string) => void } = {}) {
  const db = seededDb();
  const workoutId = startTestWorkout(db, { now: opts.now });
  opts.prepare?.(db, workoutId);
  await renderWithProviders(<Harness workoutId={workoutId} />, { db });
  return { db, workoutId };
}

const exerciseOf = (db: Db, workoutId: string, position: number) => {
  const found = getWorkout(db, workoutId)?.exercises[position];
  if (!found) throw new Error(`No exercise at ${position}`);
  return found;
};

const block = (name: string) => within(screen.getByTestId(`workout-exercise-${name}`));
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

describe('WorkoutSummaryScreen', () => {
  it('shows the title, the start time, the elapsed time against the estimate and the rest time', async () => {
    const startedAt = Date.now() - 26.25 * 60_000;
    const { db, workoutId } = await renderSummary({ now: startedAt });
    const workout = getWorkout(db, workoutId);
    const estimate = Math.round((workout?.estimatedSeconds ?? 0) / 60);

    expect(screen.getByText('Resumo do treino')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A, variação A1')).toBeOnTheScreen();
    expect(screen.getByText('Início')).toBeOnTheScreen();
    expect(screen.getByText(formatTime(startedAt))).toBeOnTheScreen();
    expect(screen.getByText('Tempo')).toBeOnTheScreen();
    expect(screen.getByText(`26 min de ${estimate}`)).toBeOnTheScreen();
    expect(screen.getByText('Descanso')).toBeOnTheScreen();
    expect(screen.getByText(formatClock(workout?.restSeconds ?? 0))).toBeOnTheScreen();
    // The summary is where the workout starts: there is no arrow back from it.
    expect(screen.queryByRole('button', { name: 'Voltar' })).not.toBeOnTheScreen();
  });

  it('refreshes the elapsed time every 20 seconds', async () => {
    jest.useFakeTimers();
    try {
      const startedAt = Date.now();
      await renderSummary({ now: startedAt });
      expect(screen.getByText(/^0 min de /)).toBeOnTheScreen();

      await act(async () => {
        jest.advanceTimersByTime(20_000 * 4);
      });

      expect(screen.getByText(/^1 min de /)).toBeOnTheScreen();
    } finally {
      jest.useRealTimers();
    }
  });

  it('lists every exercise with its set count and the values of the done sets', async () => {
    const { db, workoutId } = await renderSummary({
      prepare: (database, id) => {
        const first = exerciseOf(database, id, 0).sets[0];
        completeSet(database, first?.id ?? '', { kind: 'warmup', loadGrams: 25_000, reps: 12 });
      },
    });

    for (const name of NAMES) expect(screen.getByText(name)).toBeOnTheScreen();
    expect(screen.getAllByText('3 séries: 1 aquec. + 2 trab.')).toHaveLength(4);
    expect(screen.getAllByText('Costas').length).toBeGreaterThan(0);
    const [done] = exerciseOf(db, workoutId, 0).sets;
    const doneColumn = within(
      screen.getByTestId(`plate-bar-${exerciseOf(db, workoutId, 0).id}-item-${done?.id}`),
    );
    expect(doneColumn.getByText('25')).toBeOnTheScreen();
    expect(doneColumn.getByText('12')).toBeOnTheScreen();
  });

  it('shows no scroll indicator on the list of exercises', async () => {
    await renderSummary();

    expect(screen.getByTestId('workout-summary-scroll').props.showsVerticalScrollIndicator).toBe(
      false,
    );
  });

  it('highlights the exercise in progress and continues it from the bottom button', async () => {
    const { db, workoutId } = await renderSummary({
      prepare: (database, id) => {
        setCurrentPosition(database, id, 2);
        const third = exerciseOf(database, id, 2).sets[0];
        completeSet(database, third?.id ?? '', { kind: 'warmup', loadGrams: 10_000, reps: 12 });
      },
    });

    expect(screen.getByText('Puxada alta pela frente')).toHaveStyle({ color: colors.accent });
    expect(screen.getByText('Leg press 45°')).toHaveStyle({ color: colors.text });
    // The set of the turn is the one marked on the bar of the highlighted exercise.
    const turn = exerciseOf(db, workoutId, 2).sets[1];
    expect(
      screen.getByTestId(`plate-bar-${exerciseOf(db, workoutId, 2).id}-item-${turn?.id}`),
    ).toBeSelected();

    await press('Continuar: Puxada alta pela frente');

    expect(mockPush).toHaveBeenCalledWith(`/workout/${workoutId}/exercise/2`);
    expect(getWorkout(db, workoutId)?.currentPosition).toBe(2);
  });

  it('continues from the first exercise that was not skipped when the current one was', async () => {
    await renderSummary({
      prepare: (database, id) => {
        setExerciseSkipped(database, exerciseOf(database, id, 0).id, true);
        setExerciseSkipped(database, exerciseOf(database, id, 1).id, true);
      },
    });

    expect(screen.getByText('Puxada alta pela frente')).toHaveStyle({ color: colors.accent });
    expect(
      screen.getByRole('button', { name: 'Continuar: Puxada alta pela frente' }),
    ).toBeOnTheScreen();
  });

  it('has no continue button when every exercise was skipped', async () => {
    await renderSummary({
      prepare: (database, id) => {
        for (let position = 0; position < 4; position += 1) {
          setExerciseSkipped(database, exerciseOf(database, id, position).id, true);
        }
      },
    });

    expect(screen.queryByText(/^Continuar:/)).not.toBeOnTheScreen();
    for (const name of NAMES) expect(screen.getByText(name)).toBeOnTheScreen();
  });

  it('opens the exercise that was pressed and remembers it', async () => {
    const { db, workoutId } = await renderSummary();

    await fireEvent.press(screen.getByText('Rosca direta com barra'));

    expect(getWorkout(db, workoutId)?.currentPosition).toBe(3);
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(`/workout/${workoutId}/exercise/3`);
  });

  it('marks a replaced exercise with the name of the original', async () => {
    await renderSummary({
      prepare: (database, id) =>
        replaceWorkoutExercise(
          database,
          exerciseOf(database, id, 1).id,
          exerciseId(database, 'Agachamento livre'),
        ),
    });

    expect(screen.getByText('Agachamento livre')).toBeOnTheScreen();
    expect(
      block('Agachamento livre').getByText(
        'trocado, era Remada curvada com barra. 3 séries: 1 aquec. + 2 trab.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/trocado, era Leg press/)).not.toBeOnTheScreen();
  });

  it('shows a skipped exercise struck through and undoes the skip on press', async () => {
    const { db, workoutId } = await renderSummary({
      prepare: (database, id) => setExerciseSkipped(database, exerciseOf(database, id, 1).id, true),
    });

    expect(screen.getByText('Remada curvada com barra')).toHaveStyle({
      textDecorationLine: 'line-through',
    });
    expect(screen.getByText('pulado')).toBeOnTheScreen();
    expect(screen.getByText('toque para desfazer')).toBeOnTheScreen();
    expect(screen.getAllByText('3 séries: 1 aquec. + 2 trab.')).toHaveLength(3);

    await fireEvent.press(screen.getByText('Remada curvada com barra'));

    expect(getWorkout(db, workoutId)?.exercises[1]?.skipped).toBe(false);
    expect(screen.queryByText('pulado')).not.toBeOnTheScreen();
    expect(screen.getAllByText('3 séries: 1 aquec. + 2 trab.')).toHaveLength(4);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('adds exercises from the picker at the end', async () => {
    const { db, workoutId } = await renderSummary();
    const added = exerciseId(db, 'Agachamento livre');
    const inWorkout = getWorkout(db, workoutId)?.exercises.map((item) => item.exerciseId) ?? [];

    await press('Adicionar exercício');

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/pick-exercise',
      params: { mode: 'multiple', exclude: inWorkout.join(',') },
    });

    await act(async () => deliverPickedIds([added]));

    const exercises = getWorkout(db, workoutId)?.exercises ?? [];
    expect(exercises).toHaveLength(5);
    expect(exercises[4]?.exerciseId).toBe(added);
    expect(screen.getByText('Agachamento livre')).toBeOnTheScreen();
    expect(screen.getByText('2 séries: 2 trab.')).toBeOnTheScreen();
  });

  it('dims the list while paused and ends the workout from the top bar', async () => {
    const { db, workoutId } = await renderSummary({
      prepare: (database, id) => {
        const first = exerciseOf(database, id, 0).sets[0];
        completeSet(database, first?.id ?? '', { kind: 'warmup', loadGrams: 25_000, reps: 12 });
      },
    });
    expect(screen.getByText('Leg press 45°')).toBeOnTheScreen();

    await press('Pausar treino');

    // Touches and screen readers no longer reach the list nor the button under it.
    expect(screen.queryByText('Leg press 45°')).not.toBeOnTheScreen();
    expect(screen.getByText('Leg press 45°', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(
      screen.queryByRole('button', { name: 'Continuar: Leg press 45°' }),
    ).not.toBeOnTheScreen();

    await press('Encerrar');

    expect(getWorkout(db, workoutId)?.status).toBe('incomplete');
    expect(screen.getByText('Treino encerrado')).toBeOnTheScreen();
    expect(mockDismissAll).toHaveBeenCalledTimes(1);
  });
});
