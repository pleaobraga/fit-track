import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { BackHandler, StyleSheet } from 'react-native';

import { createPlace } from '@/db/repositories/places';
import { getRoutineDraft } from '@/db/repositories/routines';
import {
  completeSet,
  getWorkout,
  replaceWorkoutExercise,
  setCurrentPosition,
  setExerciseSkipped,
} from '@/db/repositories/workouts';
import { finishWorkout, pauseWorkout } from '@/db/repositories/workoutLifecycle';
import * as workouts from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { formatTime } from '@/domain/dates';
import { formatClockTime } from '@/domain/duration';
import { deliverPickedIds } from '@/features/exercises/pickerResult';
import { measureLines } from '@/testing/cutText';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { reorder } from '@/testing/reorder';
import { resetScreenFocus, setScreenFocused } from '@/testing/screenFocus';
import { exerciseId, seededDb } from '@/testing/routineFixtures';
import { expectWarning } from '@/testing/toastAssertions';
import { startTestWorkout } from '@/testing/workoutFixtures';
import { colors } from '@/theme/tokens';

import { ACTION_CHANGE_GUARD_MS, footClock } from './useFootGuard';
import { notifyWorkoutsChanged, useWorkout } from './useWorkout';
import WorkoutSummaryScreen from './WorkoutSummaryScreen';

const mockPush = jest.fn();
const mockDismissAll = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, dismissAll: mockDismissAll }),
  useFocusEffect:
    jest.requireActual<typeof import('@/testing/screenFocus')>('@/testing/screenFocus')
      .useFocusEffect,
}));

beforeEach(() => {
  resetScreenFocus();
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

/** The scrolling list: the name of the exercise in progress is also on the foot button. */
const list = () => within(screen.getByTestId('workout-summary-scroll'));
describe('WorkoutSummaryScreen', () => {
  it('shows the title, the start time, the elapsed time alone and the rest time', async () => {
    const startedAt = Date.now() - 26.25 * 60_000;
    const { db, workoutId } = await renderSummary({ now: startedAt });
    const workout = getWorkout(db, workoutId);

    expect(screen.getByText('Resumo do treino')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
    expect(screen.getByText('Início')).toBeOnTheScreen();
    expect(screen.getByText(formatTime(startedAt))).toBeOnTheScreen();
    expect(screen.getByText('Tempo')).toBeOnTheScreen();
    // Only the time done, never against the estimate (mockup 178).
    expect(screen.getByText('26 min')).toBeOnTheScreen();
    expect(screen.queryByText(/ de \d/)).not.toBeOnTheScreen();
    expect(screen.getByText('Descanso')).toBeOnTheScreen();
    // The rest on the clock, like the routine editor and the settings (point 6): "01:30".
    expect(screen.getByText(formatClockTime(workout?.restSeconds ?? 0))).toBeOnTheScreen();
    // The summary is where the workout starts: there is no arrow back from it.
    expect(screen.queryByRole('button', { name: 'Voltar' })).not.toBeOnTheScreen();
  });

  it('refreshes the elapsed time every 20 seconds', async () => {
    jest.useFakeTimers();
    try {
      const startedAt = Date.now();
      await renderSummary({ now: startedAt });
      expect(screen.getByText('0 min')).toBeOnTheScreen();

      await act(async () => {
        jest.advanceTimersByTime(20_000 * 4);
      });

      expect(screen.getByText('1 min')).toBeOnTheScreen();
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

    for (const name of NAMES) expect(list().getByText(name)).toBeOnTheScreen();
    expect(screen.getAllByText('1 aquec. + 2 trab.')).toHaveLength(4);
    expect(screen.getAllByText('Costas').length).toBeGreaterThan(0);
    await fireEvent.press(
      within(screen.getByTestId('workout-exercise-Leg press 45°')).getByRole('button', {
        name: 'Cargas',
      }),
    );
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

    expect(list().getByText('Puxada alta pela frente')).toHaveStyle({ color: colors.accent });
    expect(screen.getByText('Leg press 45°')).toHaveStyle({ color: colors.text });
    await fireEvent.press(
      within(screen.getByTestId('workout-exercise-Puxada alta pela frente')).getByRole('button', {
        name: 'Cargas',
      }),
    );
    // The set of the turn is the one marked on the bar of the highlighted exercise.
    const turn = exerciseOf(db, workoutId, 2).sets[1];
    expect(
      screen.getByTestId(`plate-bar-${exerciseOf(db, workoutId, 2).id}-item-${turn?.id}`),
    ).toBeSelected();

    // Two lines: "Continuar" small over the name of the exercise (mockup 168 · Option 2, D34).
    const foot = screen.getByRole('button', { name: 'Continuar: Puxada alta pela frente' });
    expect(within(foot).getByText('Continuar')).toBeOnTheScreen();
    expect(within(foot).getByText('Puxada alta pela frente').props.numberOfLines).toBe(1);
    expect(foot).toHaveStyle({ minHeight: 58 });
    // The label of the list counts the exercises with every set done (mockup 148, D9).
    expect(screen.getByText(/^EXERCÍCIOS \(\d+ DE \d+ FEITOS?\)$/)).toBeOnTheScreen();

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

    expect(list().getByText('Puxada alta pela frente')).toHaveStyle({ color: colors.accent });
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
      block('Agachamento livre').getByText('trocado, era Remada curvada com barra.'),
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
    expect(screen.getAllByText('1 aquec. + 2 trab.')).toHaveLength(3);

    await fireEvent.press(screen.getByText('Remada curvada com barra'));

    expect(getWorkout(db, workoutId)?.exercises[1]?.skipped).toBe(false);
    expect(screen.queryByText('pulado')).not.toBeOnTheScreen();
    expect(screen.getAllByText('1 aquec. + 2 trab.')).toHaveLength(4);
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
    expect(screen.getByText('2 trab.')).toBeOnTheScreen();
  });

  it('dims the list while paused and ends the workout from the top bar', async () => {
    const { db, workoutId } = await renderSummary({
      prepare: (database, id) => {
        const first = exerciseOf(database, id, 0).sets[0];
        completeSet(database, first?.id ?? '', { kind: 'warmup', loadGrams: 25_000, reps: 12 });
      },
    });
    expect(list().getByText('Leg press 45°')).toBeOnTheScreen();

    await press('Pausar treino');

    // Touches and screen readers no longer reach the list nor the button under it.
    expect(screen.queryByText('Leg press 45°')).not.toBeOnTheScreen();
    // The name, and its copy that measures it (mockup 217), are still there, out of reach.
    expect(
      screen.getAllByText('Leg press 45°', { includeHiddenElements: true })[0],
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole('button', { name: 'Continuar: Leg press 45°' }),
    ).not.toBeOnTheScreen();

    // "Encerrar" takes no press right after the pause (it is drawn where the pause button was).
    const paused = footClock.now();
    const clock = jest.spyOn(footClock, 'now').mockReturnValue(paused + ACTION_CHANGE_GUARD_MS);
    await press('Encerrar');
    clock.mockRestore();

    expect(getWorkout(db, workoutId)?.status).toBe('incomplete');
    expect(screen.queryByText('Treino encerrado')).not.toBeOnTheScreen();
    expect(mockDismissAll).toHaveBeenCalledTimes(1);
  });

  describe('ending from the top bar with no set done', () => {
    const question = 'Nenhuma série feita. Descartar este treino?';
    // "Encerrar" and "Descartar" ignore presses for a moment; here the clock is always past it.
    beforeEach(() => {
      let tick = 0;
      jest.spyOn(footClock, 'now').mockImplementation(() => (tick += 2 * ACTION_CHANGE_GUARD_MS));
    });
    afterEach(() => jest.restoreAllMocks());

    it('asks before discarding, and "Voltar ao treino" keeps the workout', async () => {
      const { db, workoutId } = await renderSummary();
      await press('Pausar treino');

      await press('Encerrar');

      expect(screen.getByText(question)).toBeOnTheScreen();
      expect(getWorkout(db, workoutId)?.status).toBe('in_progress');
      await press('Voltar ao treino');
      expect(screen.queryByText(question)).not.toBeOnTheScreen();
      expect(getWorkout(db, workoutId)?.status).toBe('in_progress');
      expect(mockDismissAll).not.toHaveBeenCalled();
    });

    it('discards it on "Descartar" with "Treino descartado"', async () => {
      const { db, workoutId } = await renderSummary();
      await press('Pausar treino');
      await press('Encerrar');

      await press('Descartar');

      expect(getWorkout(db, workoutId)).toBeNull();
      expect(screen.getByText('Treino descartado')).toBeOnTheScreen();
      expect(mockPush).not.toHaveBeenCalled();
    });
  });

  describe('when everything is done', () => {
    /** Every set of the workout done, except those of the exercise at `leave`, so it can be pending. */
    const finishAll = (database: Db, id: string, leave?: number) => {
      getWorkout(database, id)?.exercises.forEach((exercise, position) => {
        if (position === leave) return;
        for (const set of exercise.sets) {
          completeSet(database, set.id, { kind: set.kind, loadGrams: 20_000, reps: 10 });
        }
      });
    };
    const allDone = (database: Db, id: string) => finishAll(database, id);
    const endAsked = () => screen.queryByText('Encerrar o treino?');

    it('shows "Continuar: …" while a set is pending, and "Encerrar treino" once everything is done or skipped', async () => {
      const { db, workoutId } = await renderSummary({
        prepare: (database, id) => {
          finishAll(database, id, 3);
          setCurrentPosition(database, id, 3);
        },
      });
      expect(
        screen.getByRole('button', { name: 'Continuar: Rosca direta com barra' }),
      ).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Encerrar treino' })).not.toBeOnTheScreen();

      // Skipping the exercise that still has pending sets leaves nothing to do.
      await act(async () => {
        setExerciseSkipped(db, exerciseOf(db, workoutId, 3).id, true);
        notifyWorkoutsChanged();
      });

      expect(screen.getByRole('button', { name: 'Encerrar treino' })).toBeOnTheScreen();
      expect(screen.queryByText(/^Continuar:/)).not.toBeOnTheScreen();
    });

    it('draws "Encerrar treino" as the primary button, where "Continuar" was', async () => {
      await renderSummary({ prepare: allDone });

      const button = screen.getByRole('button', { name: 'Encerrar treino' });
      expect(button).toHaveStyle({ backgroundColor: colors.accentFill });
      expect(JSON.stringify(screen.toJSON())).toContain('lucide-circle-check-big');
    });

    it('keeps "Salvar alterações" in edit mode, and brings "Encerrar treino" back when it is left', async () => {
      await renderSummary({ prepare: allDone });

      await press('Editar exercícios');
      expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Encerrar treino' })).not.toBeOnTheScreen();

      await press('Editar exercícios');
      expect(screen.getByRole('button', { name: 'Encerrar treino' })).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Salvar alterações' })).not.toBeOnTheScreen();
    });

    it('asks "Encerrar o treino?" with no message, and "Cancelar" only closes it', async () => {
      const { db, workoutId } = await renderSummary({ prepare: allDone });
      expect(endAsked()).not.toBeOnTheScreen();

      await press('Encerrar treino');

      expect(endAsked()).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Encerrar' })).toBeOnTheScreen();
      expect(getWorkout(db, workoutId)?.status).toBe('in_progress');

      await press('Cancelar');

      expect(endAsked()).not.toBeOnTheScreen();
      expect(getWorkout(db, workoutId)?.status).toBe('in_progress');
      expect(mockDismissAll).not.toHaveBeenCalled();
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('ends on "Encerrar", closes the screens and opens the completed workout', async () => {
      const { db, workoutId } = await renderSummary({ prepare: allDone });
      await press('Encerrar treino');

      await press('Encerrar');

      expect(getWorkout(db, workoutId)?.status).toBe('completed');
      expect(mockDismissAll).toHaveBeenCalledTimes(1);
      expect(mockPush).toHaveBeenCalledWith(`/workout/${workoutId}?offer=place`);
      expect(screen.queryByText('Treino encerrado')).not.toBeOnTheScreen();
    });

    it('ends once when "Encerrar" is pressed twice', async () => {
      await renderSummary({ prepare: allDone });
      await press('Encerrar treino');
      const confirm = screen.getByRole('button', { name: 'Encerrar' });

      await act(async () => {
        await fireEvent.press(confirm);
        await fireEvent.press(confirm);
      });

      expect(mockDismissAll).toHaveBeenCalledTimes(1);
      expect(mockPush).toHaveBeenCalledTimes(1);
    });
  });

  describe('edit mode', () => {
    afterEach(() => jest.restoreAllMocks());

    const edit = () => press('Editar exercícios');
    const save = () => press('Salvar alterações');
    const namesInDb = (db: Db, workoutId: string) =>
      getWorkout(db, workoutId)?.exercises.map((item) => item.exerciseName);
    const rowNames = () =>
      screen
        .getAllByTestId(/^review-row-/)
        .map((row) => row.props.testID.replace('review-row-', ''));
    const hardwareBack = (addListener: jest.SpyInstance): boolean => {
      const handlers = addListener.mock.calls.map(([, handler]) => handler);
      return handlers[handlers.length - 1]?.({ type: 'hardwareBackPress', timeStamp: 0 }) ?? false;
    };

    it('shows the pencil next to pause, and the summary of today while it is off', async () => {
      await renderSummary();

      const buttons = screen
        .getAllByRole('button')
        .map((button) => button.props.accessibilityLabel);
      expect(buttons.indexOf('Editar exercícios')).toBeGreaterThanOrEqual(0);
      expect(buttons.indexOf('Editar exercícios')).toBe(buttons.indexOf('Pausar treino') - 1);
      expect(screen.getByRole('button', { name: 'Editar exercícios' })).not.toBeSelected();
      for (const name of NAMES)
        expect(block(name).getByText('1 aquec. + 2 trab.')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: /^Arrastar/ })).not.toBeOnTheScreen();
      expect(screen.queryByTestId('summary-edit-list')).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Continuar: Leg press 45°' })).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Salvar alterações' })).not.toBeOnTheScreen();
    });

    it('keeps "Continuar" on the exercise shown as in progress when the stored current one is skipped and moved', async () => {
      const { db, workoutId } = await renderSummary({
        prepare: (database, id) =>
          setExerciseSkipped(database, exerciseOf(database, id, 0).id, true),
      });
      // The stored current exercise is the first, skipped: the screen shows the second.
      expect(
        screen.getByRole('button', { name: 'Continuar: Remada curvada com barra' }),
      ).toBeOnTheScreen();

      await edit();
      await reorder('summary-edit-list', 1, 3);
      await save();

      expect(namesInDb(db, workoutId)).toEqual([
        NAMES[0],
        NAMES[2],
        NAMES[3],
        'Remada curvada com barra',
      ]);
      expect(
        screen.getByRole('button', { name: 'Continuar: Remada curvada com barra' }),
      ).toBeOnTheScreen();
    });

    it('shows short rows with handles, swap and remove, and "Salvar alterações" when it is on', async () => {
      await renderSummary({
        prepare: (database, id) => setCurrentPosition(database, id, 1),
      });

      await edit();

      expect(screen.getByRole('button', { name: 'Editar exercícios' })).toBeSelected();
      expect(screen.queryByRole('button', { name: 'Pausar treino' })).not.toBeOnTheScreen();
      expect(screen.getByTestId('summary-edit-list')).toBeOnTheScreen();
      expect(rowNames()).toEqual(NAMES);
      for (const name of NAMES) {
        expect(screen.getByRole('button', { name: `Arrastar ${name}` })).toBeOnTheScreen();
        expect(screen.getByRole('button', { name: `Trocar ${name}` })).toBeOnTheScreen();
        expect(
          screen.getByRole('button', { name: `Tirar ${name} do treino de hoje` }),
        ).toBeOnTheScreen();
      }
      // Short rows: the sets are mini dumbbells in words, never the bars of the blocks.
      expect(screen.queryAllByTestId(/^plate-bar-/, { includeHiddenElements: true })).toHaveLength(
        0,
      );
      expect(screen.getAllByText('1 aquec. + 2 trab.')).toHaveLength(4);
      expect(screen.getByText('Remada curvada com barra')).toHaveStyle({ color: colors.accent });
      expect(screen.getByText('Leg press 45°')).toHaveStyle({ color: colors.text });
      expect(screen.getByRole('button', { name: 'Adicionar exercício' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeOnTheScreen();
      expect(screen.queryByText(/^Continuar:/)).not.toBeOnTheScreen();
      // Touching a row opens nothing.
      await fireEvent.press(screen.getByText('Leg press 45°'));
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('says "pulado" on a skipped exercise and draws the done sets of a row filled', async () => {
      await renderSummary({
        prepare: (database, id) => {
          const first = exerciseOf(database, id, 0).sets[0];
          completeSet(database, first?.id ?? '', { kind: 'warmup', loadGrams: 25_000, reps: 12 });
          setExerciseSkipped(database, exerciseOf(database, id, 1).id, true);
        },
      });

      await edit();

      expect(screen.getAllByText('pulado')).toHaveLength(1);
      const row = within(screen.getByTestId('review-row-Leg press 45°'));
      const [warmup, work] = row.getAllByTestId('mini-plate', { includeHiddenElements: true });
      const painted = (plate: typeof warmup, color: string) =>
        plate?.queryAll((node) => StyleSheet.flatten(node.props.style)?.backgroundColor === color, {
          includeSelf: true,
        }).length;
      // The done warm-up is filled in its colour; a pending work set is only outlined (5-part 19x12 dumbbell).
      expect(painted(warmup, colors.warmupSet)).toBe(5);
      expect(painted(work, colors.workSet)).toBe(1);
    });

    it('shows only the handle on an exercise with a done set', async () => {
      await renderSummary({
        prepare: (database, id) => {
          const first = exerciseOf(database, id, 0).sets[0];
          completeSet(database, first?.id ?? '', { kind: 'warmup', loadGrams: 25_000, reps: 12 });
        },
      });

      await edit();

      expect(screen.getByRole('button', { name: 'Arrastar Leg press 45°' })).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Trocar Leg press 45°' })).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: /^Tirar Leg press/ })).not.toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: 'Trocar Rosca direta com barra' }),
      ).toBeOnTheScreen();
    });

    it('has no remove button on the last exercise that remains, only swap', async () => {
      await renderSummary();
      await edit();

      for (const name of NAMES.slice(0, 3)) await press(`Tirar ${name} do treino de hoje`);

      expect(rowNames()).toEqual(['Rosca direta com barra']);
      expect(screen.queryByRole('button', { name: /^Tirar/ })).not.toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: 'Trocar Rosca direta com barra' }),
      ).toBeOnTheScreen();
    });

    it('saves a reorder, a swap, a removal and an addition at once, with no success toast', async () => {
      const { db, workoutId } = await renderSummary({
        prepare: (database, id) => {
          const first = exerciseOf(database, id, 0).sets[0];
          completeSet(database, first?.id ?? '', { kind: 'warmup', loadGrams: 25_000, reps: 12 });
          setCurrentPosition(database, id, 2);
        },
      });
      const voador = exerciseId(db, 'Voador');
      const squat = exerciseId(db, 'Agachamento livre');
      const inWorkout = getWorkout(db, workoutId)?.exercises.map((item) => item.exerciseId) ?? [];
      await edit();

      await press('Trocar Remada curvada com barra');
      expect(mockPush).toHaveBeenLastCalledWith({
        pathname: '/pick-exercise',
        params: { mode: 'single', exclude: inWorkout.join(',') },
      });
      await act(async () => deliverPickedIds([voador]));
      await press('Tirar Rosca direta com barra do treino de hoje');
      await press('Adicionar exercício');
      expect(mockPush).toHaveBeenLastCalledWith({
        pathname: '/pick-exercise',
        params: {
          mode: 'multiple',
          exclude: [...inWorkout.slice(0, 1), voador, ...inWorkout.slice(2, 3)].join(','),
        },
      });
      await act(async () => deliverPickedIds([squat]));
      expect(rowNames()).toEqual([
        'Leg press 45°',
        'Voador',
        'Puxada alta pela frente',
        'Agachamento livre',
      ]);
      await reorder('summary-edit-list', 2, 0);
      expect(rowNames()).toEqual([
        'Puxada alta pela frente',
        'Leg press 45°',
        'Voador',
        'Agachamento livre',
      ]);
      // Nothing is written before saving.
      expect(namesInDb(db, workoutId)).toEqual(NAMES);

      await save();

      expect(namesInDb(db, workoutId)).toEqual([
        'Puxada alta pela frente',
        'Leg press 45°',
        'Voador',
        'Agachamento livre',
      ]);
      expect(getWorkout(db, workoutId)?.exercises[1]?.sets[0]?.completedAt).not.toBeNull();
      // Back to the normal summary, in the new order, and no toast of any kind.
      expect(screen.queryByTestId('summary-edit-list')).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Editar exercícios' })).not.toBeSelected();
      expect(screen.getByTestId('workout-exercise-Agachamento livre')).toBeOnTheScreen();
      expect(screen.queryByTestId('toast')).not.toBeOnTheScreen();
    });

    it('says "Nada mudou" as an aviso when nothing changed, and leaves the edit mode', async () => {
      const { db, workoutId } = await renderSummary();
      const before = getWorkout(db, workoutId);
      await edit();

      await save();

      expectWarning('Nada mudou');
      expect(screen.queryByTestId('summary-edit-list')).not.toBeOnTheScreen();
      expect(getWorkout(db, workoutId)).toEqual(before);
    });

    it('keeps "Continuar" on the same exercise after saving', async () => {
      const { db, workoutId } = await renderSummary({
        prepare: (database, id) => setCurrentPosition(database, id, 1),
      });
      await edit();
      await reorder('summary-edit-list', 1, 3);

      await save();

      expect(namesInDb(db, workoutId)).toEqual([
        'Leg press 45°',
        'Puxada alta pela frente',
        'Rosca direta com barra',
        'Remada curvada com barra',
      ]);
      expect(list().getByText('Remada curvada com barra')).toHaveStyle({ color: colors.accent });
      await press('Continuar: Remada curvada com barra');
      expect(mockPush).toHaveBeenCalledWith(`/workout/${workoutId}/exercise/3`);
    });

    it('keeps the edit mode and the draft when saving fails, and says why', async () => {
      const { db, workoutId } = await renderSummary();
      await edit();
      await reorder('summary-edit-list', 0, 1);
      // The workout ends somewhere else while the draft is open (with a set done, it is kept).
      const first = exerciseOf(db, workoutId, 0).sets[0];
      completeSet(db, first?.id ?? '', { kind: 'warmup', loadGrams: 25_000, reps: 12 });
      finishWorkout(db, workoutId);

      await save();

      expectWarning('Este treino já foi encerrado.');
      expect(screen.getByTestId('summary-edit-list')).toBeOnTheScreen();
      expect(rowNames()[0]).toBe('Remada curvada com barra');
      expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeOnTheScreen();
    });

    it('discards the draft from the pencil and from the back button', async () => {
      const addListener = jest.spyOn(BackHandler, 'addEventListener');
      const { db, workoutId } = await renderSummary();
      expect(addListener).not.toHaveBeenCalled();

      await edit();
      await reorder('summary-edit-list', 0, 3);
      await press('Tirar Leg press 45° do treino de hoje');
      await edit();

      expect(screen.queryByTestId('summary-edit-list')).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Continuar: Leg press 45°' })).toBeOnTheScreen();
      expect(namesInDb(db, workoutId)).toEqual(NAMES);

      await edit();
      expect(rowNames()).toEqual(NAMES);
      await reorder('summary-edit-list', 0, 3);
      let handled = false;
      await act(async () => {
        handled = hardwareBack(addListener);
      });

      expect(handled).toBe(true);
      expect(screen.queryByTestId('summary-edit-list')).not.toBeOnTheScreen();
      expect(namesInDb(db, workoutId)).toEqual(NAMES);
      await edit();
      expect(rowNames()).toEqual(NAMES);
    });

    it('saves once for two quick taps on "Salvar alterações"', async () => {
      const { db, workoutId } = await renderSummary();
      await edit();
      await press('Adicionar exercício');
      await act(async () => deliverPickedIds([exerciseId(db, 'Voador')]));
      // Both presses reach the same handler before the screen has changed, as two fast taps do.
      const write = jest.spyOn(workouts, 'applyWorkoutEdits');
      let fiber = screen.getByRole('button', { name: 'Salvar alterações' }).unstable_fiber;
      while (fiber && typeof fiber.memoizedProps?.onPress !== 'function') fiber = fiber.return;
      const onPress = fiber?.memoizedProps.onPress as () => void;

      await act(async () => {
        onPress();
        onPress();
      });

      expect(write).toHaveBeenCalledTimes(1);
      expect(namesInDb(db, workoutId)).toEqual([...NAMES, 'Voador']);
      expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
    });

    it('can edit and save again after a save', async () => {
      const { db, workoutId } = await renderSummary();
      await edit();
      await reorder('summary-edit-list', 0, 1);
      await save();
      await edit();
      await reorder('summary-edit-list', 0, 1);

      await save();

      expect(namesInDb(db, workoutId)).toEqual(NAMES);
    });

    it('starts with edit off when the summary gains focus again', async () => {
      await renderSummary();
      await edit();
      expect(screen.getByTestId('summary-edit-list')).toBeOnTheScreen();

      await act(async () => setScreenFocused(false));
      await act(async () => setScreenFocused(true));

      expect(screen.queryByTestId('summary-edit-list')).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Editar exercícios' })).not.toBeSelected();
    });

    it('keeps the draft while the picker is open and the summary gets the focus back', async () => {
      const { db } = await renderSummary();
      await edit();
      await reorder('summary-edit-list', 0, 1);

      await press('Adicionar exercício');
      await act(async () => setScreenFocused(false));
      await act(async () => deliverPickedIds([exerciseId(db, 'Voador')]));
      await act(async () => setScreenFocused(true));

      expect(rowNames()).toEqual([NAMES[1], NAMES[0], NAMES[2], NAMES[3], 'Voador']);
      // The next time it gains focus, without a picker, the draft goes.
      await act(async () => setScreenFocused(false));
      await act(async () => setScreenFocused(true));
      expect(screen.queryByTestId('summary-edit-list')).not.toBeOnTheScreen();
    });

    it('keeps the draft when the picker is closed without a choice', async () => {
      await renderSummary();
      await edit();
      await reorder('summary-edit-list', 0, 1);

      await press('Trocar Leg press 45°');
      await act(async () => setScreenFocused(false));
      await act(async () => setScreenFocused(true));

      expect(rowNames()).toEqual([NAMES[1], NAMES[0], NAMES[2], NAMES[3]]);
    });

    it('hides the pencil while paused and gives it back, with the draft, on continue', async () => {
      const { db, workoutId } = await renderSummary();
      await edit();
      await reorder('summary-edit-list', 0, 1);
      expect(screen.queryByRole('button', { name: 'Pausar treino' })).not.toBeOnTheScreen();

      await act(async () => {
        pauseWorkout(db, workoutId);
        notifyWorkoutsChanged();
      });
      expect(screen.queryByRole('button', { name: 'Editar exercícios' })).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Salvar alterações' })).not.toBeOnTheScreen();
      expect(screen.queryByTestId('summary-edit-list')).not.toBeOnTheScreen();

      await press('Continuar treino');
      expect(screen.getByRole('button', { name: 'Editar exercícios' })).toBeSelected();
      expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeOnTheScreen();
      expect(rowNames()).toEqual([NAMES[1], NAMES[0], NAMES[2], NAMES[3]]);
    });
  });
  describe('the place of the workout', () => {
    const openPlaces = () => fireEvent.press(screen.getByRole('button', { name: /^Local/ }));
    const rowNames = () =>
      screen
        .getAllByTestId(/^review-row-/)
        .map((row) => row.props.testID.replace('review-row-', ''));

    it('shows "Sem local" in the place line, and the place of the workout when it has one', async () => {
      await renderSummary();
      // One line: the pin tile, the name and the arrow, with no "Local" caption (mockup 143, D4).
      expect(screen.queryByText('Local')).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Local: Sem local' })).toBeOnTheScreen();
      expect(screen.getByText('Sem local')).toBeOnTheScreen();
      await screen.unmount();

      const db = seededDb();
      const place = createPlace(db, 'Smart Fit Centro');
      const workoutId = startTestWorkout(db, { placeId: place.id });
      await renderWithProviders(<Harness workoutId={workoutId} />, { db });
      expect(screen.getByText('Smart Fit Centro')).toBeOnTheScreen();
      expect(screen.queryByText('Sem local')).not.toBeOnTheScreen();
    });

    it('changes the place of the workout in progress from the summary', async () => {
      const { db, workoutId } = await renderSummary({
        prepare: (database) => {
          createPlace(database, 'Bluefit Savassi');
        },
      });
      const before = getWorkout(db, workoutId);

      await openPlaces();
      await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));

      const after = getWorkout(db, workoutId);
      expect(after?.placeName).toBe('Bluefit Savassi');
      expect(after).toMatchObject({
        status: 'in_progress',
        startedAt: before?.startedAt,
        currentPosition: before?.currentPosition,
      });
      expect(screen.getByText('Local salvo')).toBeOnTheScreen();
      expect(screen.getByText('Bluefit Savassi')).toBeOnTheScreen();
      expect(screen.queryByText('Local do treino')).not.toBeOnTheScreen();
    });

    it('takes no touch on the place while paused', async () => {
      await renderSummary({
        prepare: (database) => {
          createPlace(database, 'Bluefit Savassi');
        },
      });
      await press('Pausar treino');

      expect(screen.queryByRole('button', { name: /^Local/ })).not.toBeOnTheScreen();
      await fireEvent.press(
        screen.getByRole('button', { name: /^Local/, includeHiddenElements: true }),
      );

      expect(screen.queryByText('Local do treino')).not.toBeOnTheScreen();
    });

    describe('after the sheet of the places closes over the foot', () => {
      // "Cancelar" of the sheet is drawn where the foot is: the second tap of a double tap on it
      // must not act on the foot.
      let now = 0;
      beforeEach(() => {
        now = 50_000;
        jest.spyOn(footClock, 'now').mockImplementation(() => now);
      });
      afterEach(() => jest.restoreAllMocks());

      const wait = (ms: number) => {
        now += ms;
      };
      const everythingDone = (database: Db, id: string) => {
        getWorkout(database, id)?.exercises.forEach((exercise) => {
          for (const set of exercise.sets) {
            completeSet(database, set.id, { kind: set.kind, loadGrams: 20_000, reps: 10 });
          }
        });
      };

      it('ignores "Continuar: …" 100 ms after "Cancelar", then lets it through', async () => {
        await renderSummary();

        await openPlaces();
        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        wait(100);
        await press('Continuar: Leg press 45°');
        expect(mockPush).not.toHaveBeenCalled();

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await press('Continuar: Leg press 45°');
        expect(mockPush).toHaveBeenCalledTimes(1);
      });

      it('ignores "Continuar: …" 100 ms after a place is chosen', async () => {
        await renderSummary({
          prepare: (database) => {
            createPlace(database, 'Bluefit Savassi');
          },
        });

        await openPlaces();
        await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));
        wait(100);
        await press('Continuar: Leg press 45°');
        expect(mockPush).not.toHaveBeenCalled();

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await press('Continuar: Leg press 45°');
        expect(mockPush).toHaveBeenCalledTimes(1);
      });

      it('ignores "Continuar: …" 100 ms after a new place is saved', async () => {
        await renderSummary();

        await openPlaces();
        await fireEvent.press(screen.getByRole('button', { name: 'Novo local' }));
        await fireEvent.changeText(screen.getByLabelText('Nome do local'), 'Bluefit Savassi');
        await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
        wait(100);
        await press('Continuar: Leg press 45°');
        expect(mockPush).not.toHaveBeenCalled();

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await press('Continuar: Leg press 45°');
        expect(mockPush).toHaveBeenCalledTimes(1);
      });

      it('ignores "Encerrar treino" 100 ms after "Cancelar", then lets it through', async () => {
        await renderSummary({ prepare: everythingDone });

        await openPlaces();
        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        wait(100);
        await press('Encerrar treino');
        expect(screen.queryByText('Encerrar o treino?')).not.toBeOnTheScreen();

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await press('Encerrar treino');
        expect(screen.getByText('Encerrar o treino?')).toBeOnTheScreen();
      });

      it('ignores "Salvar alterações" 100 ms after "Cancelar", then lets it through', async () => {
        const { db, workoutId } = await renderSummary();
        await press('Editar exercícios');
        await reorder('summary-edit-list', 0, 1);

        await openPlaces();
        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        wait(100);
        await press('Salvar alterações');
        expect(exerciseOf(db, workoutId, 0).exerciseName).toBe(NAMES[0]);
        expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeOnTheScreen();

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await press('Salvar alterações');
        expect(exerciseOf(db, workoutId, 0).exerciseName).toBe(NAMES[1]);
      });

      it('ignores an exercise 100 ms after "Cancelar", then lets it through', async () => {
        await renderSummary();

        await openPlaces();
        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        wait(100);
        await fireEvent.press(screen.getByTestId('workout-exercise-Remada curvada com barra'));
        expect(mockPush).not.toHaveBeenCalled();

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await fireEvent.press(screen.getByTestId('workout-exercise-Remada curvada com barra'));
        expect(mockPush).toHaveBeenCalledTimes(1);
      });

      it('ignores the swap icon of an exercise in edit mode 100 ms after "Cancelar", then lets it through', async () => {
        await renderSummary();
        await press('Editar exercícios');

        await openPlaces();
        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        wait(100);
        await press('Trocar Leg press 45°');
        expect(mockPush).not.toHaveBeenCalled();

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await press('Trocar Leg press 45°');
        expect(mockPush).toHaveBeenCalledTimes(1);
      });

      it('ignores the remove icon of an exercise in edit mode 100 ms after "Cancelar", then lets it through', async () => {
        await renderSummary();
        await press('Editar exercícios');

        await openPlaces();
        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        wait(100);
        await press('Tirar Leg press 45° do treino de hoje');
        expect(screen.getByTestId('review-row-Leg press 45°')).toBeOnTheScreen();

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await press('Tirar Leg press 45° do treino de hoje');
        expect(screen.queryByTestId('review-row-Leg press 45°')).not.toBeOnTheScreen();
      });

      it('ignores "Adicionar exercício" 100 ms after "Cancelar", then lets it through', async () => {
        await renderSummary();

        await openPlaces();
        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        wait(100);
        await press('Adicionar exercício');
        expect(mockPush).not.toHaveBeenCalled();

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await press('Adicionar exercício');
        expect(mockPush).toHaveBeenCalledTimes(1);
      });

      it('ignores "Adicionar exercício" in edit mode 100 ms after "Cancelar", then lets it through', async () => {
        await renderSummary();
        await press('Editar exercícios');

        await openPlaces();
        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        wait(100);
        await press('Adicionar exercício');
        expect(mockPush).not.toHaveBeenCalled();

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await press('Adicionar exercício');
        expect(mockPush).toHaveBeenCalledTimes(1);
      });

      it('does not reopen the sheet when the field is pressed 100 ms after "Cancelar", then lets it through', async () => {
        await renderSummary();

        await openPlaces();
        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        wait(100);
        await openPlaces();
        expect(screen.queryByText('Local do treino')).not.toBeOnTheScreen();

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await openPlaces();
        expect(screen.getByText('Local do treino')).toBeOnTheScreen();
      });

      it('keeps the edit draft when the place is changed in edit mode', async () => {
        const { db, workoutId } = await renderSummary({
          prepare: (database) => {
            createPlace(database, 'Bluefit Savassi');
          },
        });
        await press('Editar exercícios');
        await reorder('summary-edit-list', 0, 1);
        await press('Tirar Rosca direta com barra do treino de hoje');
        const draftRows = rowNames();
        expect(draftRows).toEqual([NAMES[1], NAMES[0], NAMES[2]]);

        await openPlaces();
        await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));

        expect(getWorkout(db, workoutId)?.placeName).toBe('Bluefit Savassi');
        expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeOnTheScreen();
        expect(rowNames()).toEqual(draftRows);
        expect(getWorkout(db, workoutId)?.exercises.map((item) => item.exerciseName)).toEqual(
          NAMES,
        );
      });

      it('works at once when no sheet was opened before', async () => {
        await renderSummary();

        await press('Continuar: Leg press 45°');

        expect(mockPush).toHaveBeenCalledTimes(1);
      });
    });
  });
});

describe('WorkoutSummaryScreen · updating the routine from the loads of an exercise (mockup 212 · Tela 2)', () => {
  /** Leg press done with 90 kg of work instead of the planned load. */
  const heavierLegPress = (database: Db, id: string) => {
    for (const set of exerciseOf(database, id, 0).sets) {
      const loadGrams = set.kind === 'work' ? 90_000 : (set.plannedLoadGrams ?? 20_000);
      completeSet(database, set.id, { kind: set.kind, loadGrams, reps: set.plannedReps ?? 10 });
    }
  };

  it('shows "Atualizar as cargas da ficha" at the foot of the open loads, and saves the loads', async () => {
    const { db, workoutId } = await renderSummary({ prepare: heavierLegPress });
    expect(
      screen.queryByRole('button', { name: 'Atualizar as cargas da ficha' }),
    ).not.toBeOnTheScreen();

    await fireEvent.press(block('Leg press 45°').getByRole('button', { name: 'Cargas' }));
    await fireEvent.press(
      block('Remada curvada com barra').getByRole('button', { name: 'Cargas' }),
    );
    expect(screen.getAllByRole('button', { name: 'Atualizar as cargas da ficha' })).toHaveLength(1);

    await press('Atualizar as cargas da ficha');
    expect(screen.getByText('Atualizar as cargas da ficha?')).toBeOnTheScreen();
    await press('Salvar');

    const routineId = getWorkout(db, workoutId)?.routineId ?? '';
    const planned = getRoutineDraft(db, routineId)?.draft.variations[0]?.exercises[0]?.sets ?? [];
    expect(planned.filter((set) => set.kind === 'work').map((set) => set.loadGrams)).toEqual([
      90_000, 90_000,
    ]);
    expect(
      screen.queryByRole('button', { name: 'Atualizar as cargas da ficha' }),
    ).not.toBeOnTheScreen();
  });

  it('keeps the routine name to three lines (mockup 219)', async () => {
    await renderSummary();
    expect(screen.getByText('Ficha A')).toHaveProp('numberOfLines', 3);
  });

  it('opens the whole name when the cut title is tapped (mockup 223)', async () => {
    await renderSummary();
    await measureLines('summary-routine-title-measure', 4);
    await fireEvent.press(screen.getByText('Ficha A'));
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
  });

  it('does nothing when the title is not cut (mockup 223)', async () => {
    await renderSummary();
    await measureLines('summary-routine-title-measure', 1);
    await fireEvent.press(screen.getByText('Ficha A'));
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });
});

describe('WorkoutSummaryScreen: edit mode with groups (mockup 245 · opção 1)', () => {
  /** The 2nd and 3rd exercises of today in a bi-set. */
  const biSet = (db: Db, id: string) => {
    const rows = getWorkout(db, id)!.exercises.map((item, index) => ({
      workoutExerciseId: item.id,
      exerciseId: item.exerciseId,
      group: index === 1 || index === 2 ? { key: 1, kind: 'bi_set' as const } : null,
    }));
    workouts.applyWorkoutEdits(db, id, rows);
  };
  const groupsInDb = (db: Db, id: string) =>
    getWorkout(db, id)!.exercises.map((item) => item.group?.kind ?? null);

  it('draws the group frame around its members in the edit list', async () => {
    await renderSummary({ prepare: biSet });
    await press('Editar exercícios');
    const frame = within(screen.getByTestId('group-frame'));
    expect(frame.getByTestId(`review-row-${NAMES[1]}`)).toBeOnTheScreen();
    expect(frame.getByTestId(`review-row-${NAMES[2]}`)).toBeOnTheScreen();
    expect(frame.queryByTestId(`review-row-${NAMES[0]}`)).toBeNull();
    expect(screen.getByRole('button', { name: 'Arrastar o Bi-set' })).toBeOnTheScreen();
  });

  it('drags the group as one row and saves it whole', async () => {
    const { db, workoutId } = await renderSummary({ prepare: biSet });
    await press('Editar exercícios');
    // Rows: [first, group, fourth]; the group goes to the end.
    await reorder('summary-edit-list', 1, 2);
    await press('Salvar alterações');
    expect(getWorkout(db, workoutId)!.exercises.map((item) => item.exerciseName)).toEqual([
      NAMES[0],
      NAMES[3],
      NAMES[1],
      NAMES[2],
    ]);
    expect(groupsInDb(db, workoutId)).toEqual([null, null, 'bi_set', 'bi_set']);
  });

  it('joins two exercises with "Juntar" and saves the group for today', async () => {
    const { db, workoutId } = await renderSummary();
    await press('Editar exercícios');
    await press('Juntar');
    await fireEvent.press(screen.getByRole('checkbox', { name: NAMES[0] }));
    await fireEvent.press(screen.getByRole('checkbox', { name: NAMES[1] }));
    await press('Juntar 2 exercícios');
    expect(screen.getByTestId('group-frame')).toBeOnTheScreen();
    await press('Salvar alterações');
    expect(groupsInDb(db, workoutId)).toEqual(['bi_set', 'bi_set', null, null]);
  });

  it('keeps the "Juntar" link out of the summary when not editing', async () => {
    await renderSummary();
    expect(screen.queryByRole('button', { name: 'Juntar' })).not.toBeOnTheScreen();
  });
});
