import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { createPastWorkout } from '@/db/repositories/pastWorkouts';
import * as placeRoutinesRepository from '@/db/repositories/placeRoutines';
import { getRoutineDraftAt, hasPlaceVariation } from '@/db/repositories/placeRoutines';
import { createPlace, setWorkoutPlace } from '@/db/repositories/places';
import { getRoutineDraft } from '@/db/repositories/routines';
import { finishWorkout, markWorkoutCompleted } from '@/db/repositories/workoutLifecycle';
import {
  completeSet,
  getWorkout,
  setCurrentPosition,
  setExerciseSkipped,
  startWorkout,
} from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { listErrors } from '@/errors/errorLog';
import { measureLines } from '@/testing/cutText';
import { renderWithProviders } from '@/testing/renderWithProviders';
import {
  exerciseDraft,
  exerciseId,
  saveTestRoutine,
  seededDb,
  warmupSet,
} from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

import { ACTION_CHANGE_GUARD_MS, footClock } from './useFootGuard';
import { notifyWorkoutsChanged } from './useWorkout';
import WorkoutScreen from './WorkoutScreen';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockDismissTo = jest.fn();
let mockParams: { id?: string; offer?: string } = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({
      push: mockPush,
      back: mockBack,
      dismissAll: jest.fn(),
      dismissTo: mockDismissTo,
    }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

const mockOpen = jest.mocked(DateTimePickerAndroid.open);

beforeEach(() => {
  mockOpen.mockReset();
  mockPush.mockReset();
  mockBack.mockReset();
  mockDismissTo.mockReset();
  mockParams = {};
});

const MINUTE = 60_000;
/** Friday 27/11/2026, 18:05. */
const STARTED_AT = new Date(2026, 10, 27, 18, 5).getTime();

/** "Ficha A1" (four exercises, three sets each) with its first set done at 18:41, then ended. */
function incompleteWorkout(db: Db): string {
  const id = startTestWorkout(db, { now: STARTED_AT });
  const [first] = getWorkout(db, id)?.exercises[0]?.sets ?? [];
  completeSet(
    db,
    first?.id ?? '',
    { kind: 'warmup', loadGrams: 40_000, reps: 10 },
    STARTED_AT + 36 * MINUTE,
  );
  finishWorkout(db, id);
  return id;
}

/** "Ficha A2" (one exercise) with every set done, the last one at 18:39, then ended. */
function completedWorkout(db: Db): string {
  const id = startTestWorkout(db, { variationIndex: 1, now: STARTED_AT });
  getWorkout(db, id)?.exercises[0]?.sets.forEach((set, index) => {
    completeSet(
      db,
      set.id,
      { kind: set.kind, loadGrams: 60_000, reps: 8 },
      STARTED_AT + (10 + index * 12) * MINUTE,
    );
  });
  finishWorkout(db, id);
  return id;
}

async function renderDetail(prepare: (db: Db) => string) {
  const db = seededDb();
  const id = prepare(db);
  mockParams = { id };
  await renderWithProviders(<WorkoutScreen />, { db });
  return { db, id };
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
/** The names among `names` that are buttons of the screen, in the order they are drawn. */
const buttonsAmong = (names: string[]) => {
  const buttons = screen.getAllByRole('button');
  return buttons.flatMap((button) => names.filter((name) => within(button).queryByText(name)));
};

describe('WorkoutDetailScreen', () => {
  it('shows an incomplete workout with its day, times, exercises and the three ways out', async () => {
    await renderDetail(incompleteWorkout);

    expect(screen.getByText('Treino não concluído')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
    expect(screen.getByTestId('workout-day')).toBeOnTheScreen();
    expect(screen.getByText('sex, 27/11')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Horário/ })).toBeOnTheScreen();
    expect(screen.getByText('18:05 – 18:41')).toBeOnTheScreen();
    expect(screen.queryByTestId('workout-duration')).not.toBeOnTheScreen();
    // Only a warm-up was done, so no exercise is done: the four wait in the card.
    expect(screen.queryByTestId(/^workout-exercise-/)).not.toBeOnTheScreen();
    await press('4 exercícios não feitos');
    for (const name of [
      'Leg press 45°',
      'Remada curvada com barra',
      'Puxada alta pela frente',
      'Rosca direta com barra',
    ]) {
      expect(screen.getByTestId(`not-done-${name}`)).toBeOnTheScreen();
    }

    const ways = ['Continuar treino', 'Marcar como concluído'];
    expect(buttonsAmong(ways)).toEqual(ways);
    expect(screen.getByRole('button', { name: 'Mais opções' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Excluir treino' })).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Pausar treino')).not.toBeOnTheScreen();
  });

  it('keeps the routine name to three lines (mockup 219)', async () => {
    await renderDetail(incompleteWorkout);

    expect(screen.getByText('Ficha A').props.numberOfLines).toBe(3);
  });

  it('opens the whole name when the cut title is tapped (mockup 223)', async () => {
    await renderDetail(incompleteWorkout);
    await measureLines('detail-routine-title-measure', 4);
    await fireEvent.press(screen.getByText('Ficha A'));
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
  });

  it('does nothing when the title is not cut (mockup 223)', async () => {
    await renderDetail(incompleteWorkout);
    await measureLines('detail-routine-title-measure', 1);
    await fireEvent.press(screen.getByText('Ficha A'));
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });

  it('lets a tap on a button of a sheet with a field go through while the keyboard is open', async () => {
    // The place sheets are Modals inside this ScrollView in the React tree, and the responder
    // system walks that tree: with the default keyboardShouldPersistTaps ('never') the ScrollView
    // captures the first tap on anything that is not a text input, only to close the keyboard,
    // so "Salvar" of "Novo local" needs a second tap. Jest mocks the ScrollView and cannot show
    // the capture, so this checks the prop that turns it off.
    await renderDetail(completedWorkout);

    expect(screen.getByTestId('workout-detail-scroll').props.keyboardShouldPersistTaps).toBe(
      'handled',
    );
  });

  it('shows "Nenhum exercício feito." and every exercise in the card when only a warm-up was done', async () => {
    await renderDetail(incompleteWorkout);

    expect(screen.getByText('Nenhum exercício feito.')).toBeOnTheScreen();
    expect(screen.queryByTestId(/^workout-exercise-/)).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '4 exercícios não feitos' })).toBeCollapsed();

    await press('4 exercícios não feitos');

    expect(
      within(screen.getByTestId('not-done-Leg press 45°')).getByText('só aquecimento'),
    ).toBeOnTheScreen();
    for (const name of [
      'Remada curvada com barra',
      'Puxada alta pela frente',
      'Rosca direta com barra',
    ]) {
      expect(
        within(screen.getByTestId(`not-done-${name}`)).getByText('não feito'),
      ).toBeOnTheScreen();
    }
  });

  it('lists a done exercise with its done warm-up and work sets, and the others in the card', async () => {
    await renderDetail((db) => {
      const id = incompleteWorkout(db);
      // The first work set of the first exercise: 60 × 8, the second work set stays pending.
      const [, work] = getWorkout(db, id)?.exercises[0]?.sets ?? [];
      completeSet(
        db,
        work?.id ?? '',
        { kind: 'work', loadGrams: 60_000, reps: 8 },
        STARTED_AT + 38 * MINUTE,
      );
      return id;
    });

    const firstCard = screen.getByTestId('workout-exercise-Leg press 45°');
    await fireEvent.press(within(firstCard).getByRole('button', { name: 'Cargas' }));
    expect(screen.getByText('40', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText('60', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByText('Nenhum exercício feito.')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('workout-exercise-Remada curvada com barra')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '3 exercícios não feitos' })).toBeCollapsed();
  });

  it('shows no "N séries" line under the exercises, and no scroll indicator', async () => {
    // A completed workout: it has the blocks to look under.
    await renderDetail(completedWorkout);

    expect(screen.getByTestId('workout-exercise-Agachamento livre')).toBeOnTheScreen();
    expect(screen.queryByText(/séries:/)).not.toBeOnTheScreen();
    expect(screen.getByTestId('workout-detail-scroll').props.showsVerticalScrollIndicator).toBe(
      false,
    );
  });

  it('shows a completed workout with its duration and "Excluir treino" inside the ••• menu (mockup 83)', async () => {
    await renderDetail(completedWorkout);

    expect(screen.getByText('Treino concluído')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A2')).toBeOnTheScreen();
    expect(screen.getByText('sex, 27/11')).toBeOnTheScreen();
    expect(screen.getByText('18:05 – 18:39')).toBeOnTheScreen();
    expect(screen.getByTestId('workout-duration')).toBeOnTheScreen();
    expect(screen.getByText('34 min')).toBeOnTheScreen();
    expect(screen.queryByText(/34 min de /)).not.toBeOnTheScreen();
    // One divided strip with no labels (mockup 145 · Option 3, D6), and the list label (D9).
    expect(screen.queryByText('Dia')).not.toBeOnTheScreen();
    expect(screen.queryByText('Horário')).not.toBeOnTheScreen();
    expect(screen.queryByText('Duração')).not.toBeOnTheScreen();
    expect(screen.getByText(/^EXERCÍCIOS FEITOS \(\d+\)$/)).toBeOnTheScreen();
    expect(screen.getByText('Toque para corrigir')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mais opções' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Excluir treino' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Continuar treino' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Marcar como concluído' })).not.toBeOnTheScreen();
  });

  it('opens the analysis from the top bar of an ended workout', async () => {
    const completed = await renderDetail(completedWorkout);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver análise deste treino' }));
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(`/analysis/workout/${completed.id}`);

    await screen.unmount();
    mockPush.mockReset();
    const incomplete = await renderDetail(incompleteWorkout);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver análise deste treino' }));
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(`/analysis/workout/${incomplete.id}`);
  });

  it('continues an incomplete workout: the route turns into the summary', async () => {
    const { db, id } = await renderDetail((database) => {
      const workoutId = incompleteWorkout(database);
      setCurrentPosition(database, workoutId, 1);
      return workoutId;
    });

    await press('Continuar treino');

    expect(getWorkout(db, id)?.status).toBe('in_progress');
    expect(screen.getByText('Resumo do treino')).toBeOnTheScreen();
    expect(screen.queryByText('Treino não concluído')).not.toBeOnTheScreen();
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(`/workout/${id}/exercise/1`);
    expect(mockDismissTo).not.toHaveBeenCalled();
  });

  it('opens the first exercise left to do when the one it stopped on was skipped', async () => {
    const { id } = await renderDetail((database) => {
      const workoutId = incompleteWorkout(database);
      const exercises = getWorkout(database, workoutId)?.exercises ?? [];
      setExerciseSkipped(database, exercises[0]?.id ?? '', true);
      return workoutId;
    });

    await press('Continuar treino');

    expect(mockPush).toHaveBeenCalledWith(`/workout/${id}/exercise/1`);
  });

  it('hides "Continuar treino" while another workout is in progress', async () => {
    await renderDetail((db) => {
      const id = incompleteWorkout(db);
      startTestWorkout(db, { variationIndex: 1 });
      return id;
    });

    expect(screen.getByText('Treino não concluído')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Continuar treino' })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Marcar como concluído' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mais opções' })).toBeOnTheScreen();
  });

  it('marks the workout as completed and says so', async () => {
    const { db, id } = await renderDetail(incompleteWorkout);

    await press('Marcar como concluído');

    expect(getWorkout(db, id)?.status).toBe('completed');
    expect(screen.getByText('Treino marcado como concluído')).toBeOnTheScreen();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('titles the ••• menu with the routine name and the variation as a tag (mockup 140, C2)', async () => {
    await renderDetail(completedWorkout);

    await press('Mais opções');

    const title = screen.getByTestId('workout-menu-title');
    expect(within(title).getByText('Ficha A')).toBeOnTheScreen();
    expect(within(title).getByText('A2')).toBeOnTheScreen();
    expect(screen.queryByText('Ficha A2')).not.toBeOnTheScreen();
    // The tag goes to the line below when the name leaves no room for it.
    expect(StyleSheet.flatten(title.props.style).flexWrap).toBe('wrap');
  });

  it('writes the day and the place under the title of the ••• menu (mockup 148, D9)', async () => {
    await renderDetail(completedWorkout);
    await press('Mais opções');
    expect(screen.getByText('sex, 27/11 · Sem local')).toBeOnTheScreen();
  });

  it('deletes the workout from the ••• menu only after the confirmation', async () => {
    const { db, id } = await renderDetail(incompleteWorkout);

    await press('Mais opções');
    await fireEvent.press(screen.getByText('Excluir treino'));

    expect(screen.getByText('Excluir treino?')).toBeOnTheScreen();
    expect(
      screen.getByText('O treino será apagado como se não tivesse acontecido. Isso não tem volta.'),
    ).toBeOnTheScreen();
    expect(getWorkout(db, id)).not.toBeNull();

    await fireEvent.press(screen.getByText('Cancelar'));
    expect(getWorkout(db, id)).not.toBeNull();
    expect(mockBack).not.toHaveBeenCalled();

    await press('Mais opções');
    await fireEvent.press(screen.getByText('Excluir treino'));
    await press('Excluir');

    expect(getWorkout(db, id)).toBeNull();
    expect(screen.getByText('Treino excluído')).toBeOnTheScreen();
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockDismissTo).not.toHaveBeenCalled();
  });

  it('opens a done exercise to correct its sets by its position in the whole workout', async () => {
    const { id } = await renderDetail((db) => {
      const workoutId = incompleteWorkout(db);
      const exercises = getWorkout(db, workoutId)?.exercises ?? [];
      // The second exercise: its work set done, the first one stays with only a warm-up.
      const work = exercises[1]?.sets.find((set) => set.kind === 'work');
      completeSet(
        db,
        work?.id ?? '',
        { kind: 'work', loadGrams: 50_000, reps: 10 },
        STARTED_AT + 40 * MINUTE,
      );
      return workoutId;
    });

    await fireEvent.press(screen.getByTestId('workout-exercise-Remada curvada com barra'));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(`/workout/${id}/exercise/1`);
  });

  it('opens a skipped exercise from the card', async () => {
    const { id } = await renderDetail((db) => {
      const workoutId = incompleteWorkout(db);
      const exercises = getWorkout(db, workoutId)?.exercises ?? [];
      setExerciseSkipped(db, exercises[2]?.id ?? '', true);
      return workoutId;
    });

    await press('4 exercícios não feitos');
    const row = screen.getByTestId('not-done-Puxada alta pela frente');
    expect(within(row).getByText('pulado')).toBeOnTheScreen();
    await fireEvent.press(row);

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(`/workout/${id}/exercise/2`);
    expect(screen.queryByText('toque para desfazer')).not.toBeOnTheScreen();
  });

  it('has no card when every exercise is done', async () => {
    await renderDetail(completedWorkout);

    expect(screen.getByTestId('workout-exercise-Agachamento livre')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /não feitos?$/ })).not.toBeOnTheScreen();
    expect(screen.queryByText('Nenhum exercício feito.')).not.toBeOnTheScreen();
  });

  it('lists an exercise planned only with warm-up sets once its sets are done, and has no card', async () => {
    await renderDetail((db) => {
      const routineId = saveTestRoutine(db, {
        variations: [{ exercises: [exerciseDraft(db, 'Leg press 45°', [warmupSet, warmupSet])] }],
      });
      const id = startTestWorkout(db, { routineId, now: STARTED_AT });
      getWorkout(db, id)?.exercises[0]?.sets.forEach((set, index) => {
        completeSet(
          db,
          set.id,
          { kind: set.kind, loadGrams: 0, reps: 10 },
          STARTED_AT + (5 + index) * MINUTE,
        );
      });
      finishWorkout(db, id);
      return id;
    });

    expect(screen.getByTestId('workout-exercise-Leg press 45°')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /não feitos?$/ })).not.toBeOnTheScreen();
    expect(screen.queryByText('Nenhum exercício feito.')).not.toBeOnTheScreen();
  });

  describe('a workout launched for a past day', () => {
    /** A Wednesday, long past: the workout is created now, for that day, without times. */
    const DAY = '2026-11-25';

    /** "Ficha A1" launched for the day: not concluded, every set pending, times unknown. */
    function launchedWorkout(db: Db): string {
      const routineId = saveTestRoutine(db);
      const variation = getRoutineDraft(db, routineId)?.draft.variations[0];
      return createPastWorkout(
        db,
        {
          routineId,
          variationIndex: 0,
          date: DAY,
          exercises: (variation?.exercises ?? []).map((exercise) => ({
            exerciseId: exercise.exerciseId,
            originalExerciseId: null,
            sets: exercise.sets,
          })),
        },
        '2026-12-01',
      ).id;
    }

    /** Answers the clock that the last press opened with a time (on another day, on purpose). */
    async function answerClock(hour: number, minute: number) {
      const options = mockOpen.mock.calls.at(-1)?.[0];
      await act(async () => {
        options?.onChange?.(
          { type: 'set', nativeEvent: {} } as never,
          new Date(2031, 2, 3, hour, minute),
        );
      });
    }

    async function setTimes(start: [number, number], end: [number, number]) {
      await fireEvent.press(screen.getByRole('button', { name: /^Início/ }));
      await answerClock(...start);
      await fireEvent.press(screen.getByRole('button', { name: /^Fim/ }));
      await answerClock(...end);
      await press('Salvar');
    }

    it('shows "não informado" for the time, no duration, and never the stored placeholder times', async () => {
      await renderDetail(launchedWorkout);

      expect(screen.getByText('Treino não concluído')).toBeOnTheScreen();
      expect(screen.getByText('qua, 25/11')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: /^Horário/ })).toBeOnTheScreen();
      expect(screen.getByText('não informado')).toBeOnTheScreen();
      expect(screen.queryByText('12:00 – 12:00')).not.toBeOnTheScreen();
      expect(screen.queryByTestId('workout-duration')).not.toBeOnTheScreen();
    });

    it('puts a launched past workout with no times at a place too', async () => {
      const { db, id } = await renderDetail(launchedWorkout);
      const bluefit = createPlace(db, 'Bluefit Savassi');

      await fireEvent.press(screen.getByRole('button', { name: /^Local/ }));
      await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));

      expect(getWorkout(db, id)).toMatchObject({ placeId: bluefit.id, timesKnown: false });
      expect(screen.getByText('não informado')).toBeOnTheScreen();
    });

    it('shows "Nenhum exercício feito." for a workout launched for a past day, with every exercise in the card', async () => {
      const { id } = await renderDetail(launchedWorkout);

      expect(screen.getByText('Nenhum exercício feito.')).toBeOnTheScreen();
      expect(screen.queryByTestId(/^workout-exercise-/)).not.toBeOnTheScreen();

      await press('4 exercícios não feitos');
      for (const name of [
        'Leg press 45°',
        'Remada curvada com barra',
        'Puxada alta pela frente',
        'Rosca direta com barra',
      ]) {
        expect(
          within(screen.getByTestId(`not-done-${name}`)).getByText('não feito'),
        ).toBeOnTheScreen();
      }
      // They stay at hand: they are how this workout gets filled.
      await fireEvent.press(screen.getByTestId('not-done-Rosca direta com barra'));
      expect(mockPush).toHaveBeenCalledWith(`/workout/${id}/exercise/3`);
    });

    it('shows no duration for a concluded workout whose times were never informed', async () => {
      await renderDetail((db) => {
        const id = launchedWorkout(db);
        markWorkoutCompleted(db, id);
        return id;
      });

      expect(screen.getByText('Treino concluído')).toBeOnTheScreen();
      expect(screen.getByText('não informado')).toBeOnTheScreen();
      expect(screen.queryByTestId('workout-duration')).not.toBeOnTheScreen();
    });

    it('never offers "Continuar treino", but keeps the other ways out', async () => {
      await renderDetail(launchedWorkout);

      expect(screen.queryByRole('button', { name: 'Continuar treino' })).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Marcar como concluído' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Mais opções' })).toBeOnTheScreen();
    });

    it('still offers no "Continuar treino" once the times are set', async () => {
      await renderDetail(launchedWorkout);

      await fireEvent.press(screen.getByRole('button', { name: /^Horário/ }));
      await setTimes([18, 18], [18, 52]);

      expect(screen.getByText('18:18 – 18:52')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Continuar treino' })).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Marcar como concluído' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Mais opções' })).toBeOnTheScreen();
    });

    it('shows the duration of a workout that is not concluded once its times are set', async () => {
      await renderDetail(launchedWorkout);
      expect(screen.queryByTestId('workout-duration')).not.toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: /^Horário/ }));
      await setTimes([18, 18], [18, 52]);

      expect(screen.getByText('Treino não concluído')).toBeOnTheScreen();
      expect(screen.getByTestId('workout-duration')).toBeOnTheScreen();
      expect(screen.getByText('34 min')).toBeOnTheScreen();
    });

    it('opens the sheet from "Horário", with nothing chosen and "Salvar" off', async () => {
      await renderDetail(launchedWorkout);
      expect(screen.queryByText('Horário do treino')).not.toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: /^Horário/ }));

      expect(screen.getByText('Horário do treino')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
      await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
      expect(screen.queryByText('Horário do treino')).not.toBeOnTheScreen();
      expect(screen.getByText('não informado')).toBeOnTheScreen();
    });

    it('saves the times and shows the new time range and duration', async () => {
      const { db, id } = await renderDetail((database) => {
        const workoutId = launchedWorkout(database);
        markWorkoutCompleted(database, workoutId);
        return workoutId;
      });

      await fireEvent.press(screen.getByRole('button', { name: /^Horário/ }));
      await setTimes([18, 18], [18, 52]);

      const saved = getWorkout(db, id);
      expect(saved).toMatchObject({
        timesKnown: true,
        startedAt: new Date(2026, 10, 25, 18, 18).getTime(),
        endedAt: new Date(2026, 10, 25, 18, 52).getTime(),
      });
      expect(screen.getByText('Horário salvo')).toBeOnTheScreen();
      expect(screen.queryByText('Horário do treino')).not.toBeOnTheScreen();
      expect(screen.getByText('18:18 – 18:52')).toBeOnTheScreen();
      expect(screen.queryByText('não informado')).not.toBeOnTheScreen();
      expect(screen.getByTestId('workout-duration')).toBeOnTheScreen();
      expect(screen.getByText('34 min')).toBeOnTheScreen();
    });

    it('adjusts the times of a normal workout too, starting from its own times', async () => {
      const { db, id } = await renderDetail(completedWorkout);

      await fireEvent.press(screen.getByRole('button', { name: /^Horário/ }));
      expect(screen.getByRole('button', { name: /^Início/ })).toHaveTextContent(/18:05/);
      expect(screen.getByRole('button', { name: /^Fim/ })).toHaveTextContent(/18:39/);
      await setTimes([18, 0], [18, 40]);

      expect(getWorkout(db, id)?.elapsedMs).toBe(40 * MINUTE);
      expect(screen.getByText('18:00 – 18:40')).toBeOnTheScreen();
    });
  });
  describe('the place of the workout', () => {
    it('shows the place line as "Sem local" for a workout without a place', async () => {
      await renderDetail(completedWorkout);

      expect(screen.queryByText('Local')).not.toBeOnTheScreen();
      expect(screen.getByText('Sem local')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: /^Local/ })).toBeOnTheScreen();
    });

    it('shows the place of the workout', async () => {
      await renderDetail((db) => {
        const id = completedWorkout(db);
        setWorkoutPlace(db, id, createPlace(db, 'Smart Fit Centro').id);
        return id;
      });

      expect(screen.getByText('Smart Fit Centro')).toBeOnTheScreen();
      expect(screen.queryByText('Sem local')).not.toBeOnTheScreen();
    });

    it('changes the place of an ended workout without touching its status or times', async () => {
      const { db, id } = await renderDetail(incompleteWorkout);
      const bluefit = createPlace(db, 'Bluefit Savassi');
      const before = getWorkout(db, id);

      await fireEvent.press(screen.getByRole('button', { name: /^Local/ }));
      await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));

      const after = getWorkout(db, id);
      expect(after?.placeId).toBe(bluefit.id);
      expect(after).toMatchObject({
        status: 'incomplete',
        startedAt: before?.startedAt,
        endedAt: before?.endedAt,
        timesKnown: true,
        elapsedMs: before?.elapsedMs,
        date: before?.date,
      });
      expect(screen.getByText('Local salvo')).toBeOnTheScreen();
      expect(screen.getByText('Bluefit Savassi')).toBeOnTheScreen();
      expect(screen.getByText('Treino não concluído')).toBeOnTheScreen();
      expect(screen.getByText('18:05 – 18:41')).toBeOnTheScreen();
      expect(mockBack).not.toHaveBeenCalled();
    });

    describe('after the sheet of the places closes over the ways out', () => {
      // "Cancelar" of the sheet is drawn at the bottom of the screen, where "Continuar treino" and
      // "Marcar como concluído" may be: the second tap of a double tap on it must not act on them.
      let now = 0;
      beforeEach(() => {
        now = 50_000;
        jest.spyOn(footClock, 'now').mockImplementation(() => now);
      });
      afterEach(() => jest.restoreAllMocks());

      const wait = (ms: number) => {
        now += ms;
      };

      it('ignores "Marcar como concluído" 100 ms after "Cancelar", then lets it through', async () => {
        const { db, id } = await renderDetail(incompleteWorkout);

        await fireEvent.press(screen.getByRole('button', { name: /^Local/ }));
        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        wait(100);
        await press('Marcar como concluído');
        expect(getWorkout(db, id)?.status).toBe('incomplete');
        expect(mockBack).not.toHaveBeenCalled();

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await press('Marcar como concluído');
        expect(getWorkout(db, id)?.status).toBe('completed');
      });

      it('ignores "Continuar treino" 100 ms after a place is chosen, then lets it through', async () => {
        const { db, id } = await renderDetail(incompleteWorkout);
        createPlace(db, 'Bluefit Savassi');

        await fireEvent.press(screen.getByRole('button', { name: /^Local/ }));
        await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));
        wait(100);
        await press('Continuar treino');
        expect(getWorkout(db, id)?.status).toBe('incomplete');
        expect(mockPush).not.toHaveBeenCalled();

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await press('Continuar treino');
        expect(getWorkout(db, id)?.status).toBe('in_progress');
      });

      it('ignores "Mais opções" 100 ms after "Cancelar", then lets it through', async () => {
        await renderDetail(completedWorkout);

        await fireEvent.press(screen.getByRole('button', { name: /^Local/ }));
        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        wait(100);
        await press('Mais opções');
        expect(screen.queryByText('Excluir treino')).not.toBeOnTheScreen();

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await press('Mais opções');
        expect(screen.getByText('Excluir treino')).toBeOnTheScreen();
      });

      it('ignores a done exercise 100 ms after "Cancelar", then lets it through', async () => {
        await renderDetail(completedWorkout);

        await fireEvent.press(screen.getByRole('button', { name: /^Local/ }));
        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        wait(100);
        await fireEvent.press(screen.getByTestId(/^workout-exercise-/));
        expect(mockPush).not.toHaveBeenCalled();

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await fireEvent.press(screen.getByTestId(/^workout-exercise-/));
        expect(mockPush).toHaveBeenCalledTimes(1);
      });

      it('does not reopen the sheet when the field is pressed 100 ms after "Cancelar", then lets it through', async () => {
        await renderDetail(completedWorkout);

        await fireEvent.press(screen.getByRole('button', { name: /^Local/ }));
        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        wait(100);
        await fireEvent.press(screen.getByRole('button', { name: /^Local/ }));
        expect(screen.queryByText('Local do treino')).not.toBeOnTheScreen();

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await fireEvent.press(screen.getByRole('button', { name: /^Local/ }));
        expect(screen.getByText('Local do treino')).toBeOnTheScreen();
      });

      it('ignores "Marcar como concluído" 100 ms after "Cancelar" of the sheet of the times, then lets it through', async () => {
        const { db, id } = await renderDetail(incompleteWorkout);

        await fireEvent.press(screen.getByRole('button', { name: /^Horário/ }));
        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        wait(100);
        await press('Marcar como concluído');
        expect(getWorkout(db, id)?.status).toBe('incomplete');

        wait(ACTION_CHANGE_GUARD_MS - 100);
        await press('Marcar como concluído');
        expect(getWorkout(db, id)?.status).toBe('completed');
      });

      it('works at once when no sheet was opened before', async () => {
        const { db, id } = await renderDetail(incompleteWorkout);

        await press('Marcar como concluído');

        expect(getWorkout(db, id)?.status).toBe('completed');
      });
    });
  });
});

describe('WorkoutDetailScreen: the offer to save the list for the place (mockups 207 and 208)', () => {
  let routineId = '';
  let placeId = '';

  /** "Ficha A1" at Bluefit with Leg press swapped for Agachamento livre and Rosca direta taken off, then ended. */
  function changedAtPlace(db: Db, place = true): string {
    routineId = saveTestRoutine(db);
    placeId = createPlace(db, 'Bluefit Savassi').id;
    const names: [string, string | null][] = [
      ['Agachamento livre', 'Leg press 45°'],
      ['Remada curvada com barra', null],
      ['Puxada alta pela frente', null],
    ];
    const { id } = startWorkout(
      db,
      {
        routineId,
        variationIndex: 0,
        placeId: place ? placeId : null,
        exercises: names.map(([name, original]) => ({
          exerciseId: exerciseId(db, name),
          originalExerciseId: original === null ? null : exerciseId(db, original),
          sets: exerciseDraft(db, name).sets,
        })),
      },
      STARTED_AT,
    );
    const [first] = getWorkout(db, id)?.exercises[0]?.sets ?? [];
    completeSet(
      db,
      first?.id ?? '',
      { kind: 'warmup', loadGrams: 40_000, reps: 10 },
      STARTED_AT + 10 * MINUTE,
    );
    finishWorkout(db, id);
    return id;
  }

  async function renderOffered(prepare: (db: Db) => string = changedAtPlace, offer = true) {
    const db = seededDb();
    const id = prepare(db);
    mockParams = offer ? { id, offer: 'place' } : { id };
    await renderWithProviders(<WorkoutScreen />, { db });
    return { db, id };
  }

  const title = 'Salvar esta ficha para este local?';

  it('offers to save the list for the place right after the workout ended', async () => {
    await renderOffered();
    expect(screen.getByText(title)).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Neste treino você trocou 1 exercício e tirou 1. Salvando, esta ficha passa a ser assim em Bluefit Savassi. A ficha padrão e os outros locais não mudam.',
      ),
    ).toBeOnTheScreen();
  });

  it('saves the list for the place with "Salvar"', async () => {
    const { db } = await renderOffered();
    const routine = getRoutineDraft(db, routineId);

    const buttons = screen.getAllByRole('button', { name: 'Salvar' });
    await fireEvent.press(buttons[buttons.length - 1] as never);

    expect(getRoutineDraftAt(db, routineId, placeId)?.own).toEqual([true, false]);
    expect(getRoutineDraft(db, routineId)).toEqual(routine);
    expect(screen.queryByText(title)).not.toBeOnTheScreen();
    expect(screen.getByText('Ficha salva para Bluefit Savassi')).toBeOnTheScreen();
  });

  it('writes nothing with "Agora não", and does not offer again', async () => {
    const { db } = await renderOffered();
    await press('Agora não');

    expect(screen.queryByText(title)).not.toBeOnTheScreen();
    expect(hasPlaceVariation(db, { routineId, placeId, variationIndex: 0 })).toBe(false);
    // Another read of the workout (its screens tell the readers) does not bring the sheet back.
    await act(async () => notifyWorkoutsChanged());
    expect(screen.queryByText(title)).not.toBeOnTheScreen();
  });

  it('offers nothing when the workout is opened again later', async () => {
    await renderOffered(changedAtPlace, false);
    expect(screen.queryByText(title)).not.toBeOnTheScreen();
  });

  it('offers nothing for a workout without place or done as its list', async () => {
    await renderOffered((db) => changedAtPlace(db, false));
    expect(screen.queryByText(title)).not.toBeOnTheScreen();
  });

  it('offers nothing for a workout done as its list at the place', async () => {
    await renderOffered((db) => {
      const place = createPlace(db, 'Bluefit Savassi').id;
      const id = startTestWorkout(db, { now: STARTED_AT, placeId: place });
      const [first] = getWorkout(db, id)?.exercises[0]?.sets ?? [];
      completeSet(
        db,
        first?.id ?? '',
        { kind: 'warmup', loadGrams: 40_000, reps: 10 },
        STARTED_AT + MINUTE,
      );
      finishWorkout(db, id);
      return id;
    });
    expect(screen.queryByText(title)).not.toBeOnTheScreen();
  });

  it('keeps the sheet when saving fails', async () => {
    const { db } = await renderOffered();
    jest.spyOn(placeRoutinesRepository, 'saveWorkoutListAtPlace').mockImplementation(() => {
      throw new Error('disk full');
    });
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    const buttons = screen.getAllByRole('button', { name: 'Salvar' });
    await fireEvent.press(buttons[buttons.length - 1] as never);

    expect(listErrors(db)[0]?.message).toBe('disk full');
    expect(screen.getByText(title)).toBeOnTheScreen();
    consoleError.mockRestore();
    jest.restoreAllMocks();
  });
});

describe('WorkoutDetailScreen · updating the routine from the loads of an exercise', () => {
  it('offers it at the foot of the open loads of an ended workout', async () => {
    await renderDetail(completedWorkout);
    await fireEvent.press(
      within(screen.getByTestId('workout-exercise-Agachamento livre')).getByRole('button', {
        name: 'Cargas',
      }),
    );

    await press('Atualizar as cargas da ficha');
    await press('Salvar');

    expect(
      screen.queryByRole('button', { name: 'Atualizar as cargas da ficha' }),
    ).not.toBeOnTheScreen();
  });
});
