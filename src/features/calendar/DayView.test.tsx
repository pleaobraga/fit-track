import { fireEvent, screen, within } from '@testing-library/react-native';

import { createPlace, setWorkoutPlace } from '@/db/repositories/places';
import { getCalendarDays, registerAbsence, type CalendarDay } from '@/db/repositories/planning';
import { createPastWorkout } from '@/db/repositories/pastWorkouts';
import { archiveRoutine, getRoutineDraft } from '@/db/repositories/routines';
import { finishWorkout } from '@/db/repositories/workoutLifecycle';
import { completeSet, getWorkout } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { listErrors } from '@/errors/errorLog';
import { formatMinutes } from '@/domain/workouts/estimate';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { exerciseDraft, routineDraft, saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { startTestWorkout, withSecondWorkoutOn } from '@/testing/workoutFixtures';

import * as workoutHook from '../workout/useWorkout';
import { DayView } from './DayView';
import { measureLines } from '@/testing/cutText';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

beforeEach(() => {
  mockPush.mockReset();
});

afterEach(() => {
  jest.restoreAllMocks();
});

const MINUTE = 60_000;
const TODAY = '2026-11-30';
const A1_EXERCISES = ['Leg press 45°', 'Remada curvada com barra', 'Puxada alta pela frente'];

const at = (month: number, date: number, hour: number, minute = 0) =>
  new Date(2026, month - 1, date, hour, minute).getTime();

/**
 * A workout of Ficha A1 started at `start`. `sets` of its 12 sets are done, evenly, with the last
 * one `minutes` after the start; with every set done it ends completed, otherwise incomplete.
 */
function endedWorkout(
  db: Db,
  routineId: string,
  start: number,
  minutes: number,
  sets = 12,
): string {
  const id = startTestWorkout(db, { routineId, now: start });
  (getWorkout(db, id)?.exercises ?? [])
    .flatMap((item) => item.sets)
    .slice(0, sets)
    .forEach((set, index) => {
      completeSet(
        db,
        set.id,
        { kind: set.kind, loadGrams: 50_000, reps: 10 },
        start + Math.round(((index + 1) * minutes * MINUTE) / sets),
      );
    });
  finishWorkout(db, id);
  return id;
}

/** A workout of Ficha A1 that ends with every set done of the exercises at `positions`, and nothing else. */
function endedWorkoutDoing(db: Db, routineId: string, start: number, positions: number[]): string {
  const id = startTestWorkout(db, { routineId, now: start });
  (getWorkout(db, id)?.exercises ?? []).forEach((item, position) => {
    if (!positions.includes(position)) return;
    item.sets.forEach((set, index) => {
      completeSet(
        db,
        set.id,
        { kind: set.kind, loadGrams: 50_000, reps: 10 },
        start + (position * 3 + index + 1) * MINUTE,
      );
    });
  });
  finishWorkout(db, id);
  return id;
}

/** A workout of Ficha A1 launched for a past day: not concluded, every set pending. */
function launchedWorkout(db: Db, routineId: string, date: string): string {
  const variation = getRoutineDraft(db, routineId)?.draft.variations[0];
  return createPastWorkout(
    db,
    {
      routineId,
      variationIndex: 0,
      date,
      exercises: (variation?.exercises ?? []).map((exercise) => ({
        exerciseId: exercise.exerciseId,
        originalExerciseId: null,
        sets: exercise.sets,
      })),
    },
    TODAY,
  ).id;
}

function dayOf(db: Db, date: string, today = TODAY): CalendarDay {
  const [first] = getCalendarDays(db, date, date, today);
  if (!first) throw new Error(`No day: ${date}`);
  return first;
}

async function renderDay(db: Db, day: CalendarDay, today = TODAY) {
  await renderWithProviders(<DayView day={day} today={today} />, { db });
}

describe('DayView', () => {
  it('shows a past workout with times, duration against the estimate, status and exercises', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    endedWorkout(db, routineId, at(11, 26, 18, 20), 42);
    await renderDay(db, dayOf(db, '2026-11-26'));

    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
    expect(screen.getByText('42 min')).toBeOnTheScreen();
    expect(screen.getByText('18:20 – 19:02')).toBeOnTheScreen();
    expect(screen.queryByText(/previstos/)).not.toBeOnTheScreen();
    // "✓ Feito", as the finished workout and its analysis (mockup 166, D36).
    expect(screen.getByText('Feito')).toBeOnTheScreen();
    expect(screen.queryByText('concluído')).not.toBeOnTheScreen();
    expect(screen.queryByText('Não concluído')).not.toBeOnTheScreen();
    for (const name of A1_EXERCISES) {
      expect(screen.getByTestId(`workout-exercise-${name}`)).toBeOnTheScreen();
    }
    // Collapsed by default (mockup 82): pressing "Cargas" reveals the table under the dumbbells.
    const first = within(screen.getByTestId('workout-exercise-Leg press 45°'));
    await fireEvent.press(first.getByRole('button', { name: 'Cargas' }));
    expect(screen.getAllByText('50', { includeHiddenElements: true })).toHaveLength(3);
    expect(screen.queryByText(/séries:/)).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Continuar treino' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Desfazer falta' })).not.toBeOnTheScreen();
  });

  it('shows the place of an ended workout, under the title and before the times', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const ended = endedWorkout(db, routineId, at(11, 26, 18, 20), 42);
    setWorkoutPlace(db, ended, createPlace(db, 'Smart Fit Centro').id);
    await renderDay(db, dayOf(db, '2026-11-26'));

    const block = within(screen.getByTestId(`day-workout-${ended}`));
    expect(block.getByLabelText('Local: Smart Fit Centro')).toBeOnTheScreen();
    expect(block.getByText('Smart Fit Centro')).toBeOnTheScreen();
    expect(block.getByText('Ficha A')).toBeOnTheScreen();
    expect(block.getByText('A1')).toBeOnTheScreen();
  });

  it('shows the place of a workout in progress', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const place = createPlace(db, 'Bluefit Savassi');
    startTestWorkout(db, { routineId, now: at(11, 30, 18, 0), placeId: place.id });
    await renderDay(db, dayOf(db, TODAY));
    expect(screen.getByLabelText('Local: Bluefit Savassi')).toBeOnTheScreen();
  });

  it('shows no place line for workouts without a place', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    endedWorkout(db, routineId, at(11, 26, 18, 20), 42);
    await renderDay(db, dayOf(db, '2026-11-26'));
    expect(screen.queryByLabelText(/^Local:/)).not.toBeOnTheScreen();

    await screen.unmount();
    startTestWorkout(db, { routineId, now: at(11, 30, 18, 0) });
    await renderDay(db, dayOf(db, TODAY));
    expect(screen.queryByLabelText(/^Local:/)).not.toBeOnTheScreen();
  });

  it('shows a workout that was not concluded with the warning mark', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    endedWorkout(db, routineId, at(11, 26, 18, 20), 10, 1);
    await renderDay(db, dayOf(db, '2026-11-26'));

    expect(screen.getByText('Não concluído')).toBeOnTheScreen();
    expect(screen.queryByText('Feito')).not.toBeOnTheScreen();
    expect(screen.getByText('10 min')).toBeOnTheScreen();
    expect(screen.getByText('18:20 – 18:30')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Continuar treino' })).not.toBeOnTheScreen();
    // The only set done is a warm-up: no exercise is done, all of them wait in the card.
    expect(screen.getByText('Nenhum exercício feito.')).toBeOnTheScreen();
    expect(screen.queryByTestId('workout-exercise-Leg press 45°')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '4 exercícios não feitos' })).toBeOnTheScreen();
  });

  it('says the times were not informed for a workout created on a past day', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    launchedWorkout(db, routineId, '2026-11-25');
    await renderDay(db, dayOf(db, '2026-11-25'));

    expect(screen.getByText('horário não informado')).toBeOnTheScreen();
    expect(screen.queryByText(/previstos/)).not.toBeOnTheScreen();
    expect(screen.getByText('Não concluído')).toBeOnTheScreen();
    expect(screen.getByText('Nenhum exercício feito.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Continuar treino' })).not.toBeOnTheScreen();
  });

  it('shows only the done exercises with their done sets, warm-ups included, and the others in a closed card', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    // The warm-up and the first work set of the first exercise: 50 × 10 twice; its second work set is pending.
    endedWorkout(db, routineId, at(11, 26, 18, 20), 10, 2);
    await renderDay(db, dayOf(db, '2026-11-26'));

    const first = within(screen.getByTestId('workout-exercise-Leg press 45°'));
    await fireEvent.press(first.getByRole('button', { name: 'Cargas' }));
    expect(screen.getAllByText('50', { includeHiddenElements: true })).toHaveLength(2);
    for (const name of A1_EXERCISES.slice(1)) {
      expect(screen.queryByTestId(`workout-exercise-${name}`)).not.toBeOnTheScreen();
    }
    expect(screen.queryByText('Nenhum exercício feito.')).not.toBeOnTheScreen();
    const card = screen.getByRole('button', { name: '3 exercícios não feitos' });
    expect(card).toBeCollapsed();
    expect(screen.queryByTestId('not-done-Remada curvada com barra')).not.toBeOnTheScreen();
  });

  it('puts an exercise with only the warm-up done in the card as "só aquecimento"', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    // Every set of the first exercise, then only the warm-up of the second.
    endedWorkout(db, routineId, at(11, 26, 18, 20), 10, 4);
    await renderDay(db, dayOf(db, '2026-11-26'));

    expect(screen.getByTestId('workout-exercise-Leg press 45°')).toBeOnTheScreen();
    expect(screen.queryByTestId('workout-exercise-Remada curvada com barra')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: '3 exercícios não feitos' }));

    const row = within(screen.getByTestId('not-done-Remada curvada com barra'));
    expect(row.getByText('só aquecimento')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('not-done-Puxada alta pela frente')).getByText('não feito'),
    ).toBeOnTheScreen();
  });

  it('opens a done exercise and a not-done one by their positions in the whole workout', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = endedWorkoutDoing(db, routineId, at(11, 26, 18, 20), [1]);
    await renderDay(db, dayOf(db, '2026-11-26'));

    expect(screen.queryByTestId('workout-exercise-Leg press 45°')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('workout-exercise-Remada curvada com barra'));
    expect(mockPush).toHaveBeenLastCalledWith(`/workout/${id}/exercise/1`);

    await fireEvent.press(screen.getByRole('button', { name: '3 exercícios não feitos' }));
    await fireEvent.press(screen.getByTestId('not-done-Leg press 45°'));
    expect(mockPush).toHaveBeenLastCalledWith(`/workout/${id}/exercise/0`);
    await fireEvent.press(screen.getByTestId('not-done-Rosca direta com barra'));
    expect(mockPush).toHaveBeenLastCalledWith(`/workout/${id}/exercise/3`);
  });

  it('shows "Nenhum exercício feito." and the card for a workout launched for a past day and not filled', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = launchedWorkout(db, routineId, '2026-11-25');
    await renderDay(db, dayOf(db, '2026-11-25'));

    expect(screen.getByText('Nenhum exercício feito.')).toBeOnTheScreen();
    expect(screen.queryByTestId(/^workout-exercise-/)).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: '4 exercícios não feitos' }));

    for (const name of [...A1_EXERCISES, 'Rosca direta com barra']) {
      expect(
        within(screen.getByTestId(`not-done-${name}`)).getByText('não feito'),
      ).toBeOnTheScreen();
    }
    // The exercises stay at hand: they are how a workout launched for a past day gets filled.
    await fireEvent.press(screen.getByTestId('not-done-Leg press 45°'));
    expect(mockPush).toHaveBeenLastCalledWith(`/workout/${id}/exercise/0`);
  });

  it('shows neither a list nor "Nenhum exercício feito." for a workout that could not be read', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    endedWorkout(db, routineId, at(11, 26, 18, 20), 42);
    const day = dayOf(db, '2026-11-26');
    // The entry is there, the workout is not: what a failed read of it leaves.
    const unread: CalendarDay = {
      ...day,
      entries: day.entries.map((entry) =>
        entry.kind === 'workout' ? { ...entry, workoutId: 'gone' } : entry,
      ),
    };
    await renderDay(db, unread);

    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
    expect(screen.queryByText('Nenhum exercício feito.')).not.toBeOnTheScreen();
    expect(screen.queryByTestId(/^workout-exercise-/)).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /não feitos?$/ })).not.toBeOnTheScreen();
  });

  it('has no card when every exercise is done', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    endedWorkout(db, routineId, at(11, 26, 18, 20), 42);
    await renderDay(db, dayOf(db, '2026-11-26'));

    expect(screen.queryByRole('button', { name: /não feitos?$/ })).not.toBeOnTheScreen();
    expect(screen.queryByText('Nenhum exercício feito.')).not.toBeOnTheScreen();
  });

  it('opens the workout from its title and an exercise for correction', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = endedWorkout(db, routineId, at(11, 26, 18, 20), 42);
    await renderDay(db, dayOf(db, '2026-11-26'));

    await fireEvent.press(screen.getByRole('button', { name: 'Ficha A, variação A1' }));
    expect(mockPush).toHaveBeenLastCalledWith(`/workout/${id}`);

    await fireEvent.press(screen.getByTestId('workout-exercise-Remada curvada com barra'));
    expect(mockPush).toHaveBeenLastCalledWith(`/workout/${id}/exercise/1`);
    expect(mockPush).toHaveBeenCalledTimes(2);
  });

  it('shows a workout in progress with its title and "Continuar treino" only', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = startTestWorkout(db, { routineId, now: at(11, 30, 18, 0) });
    await renderDay(db, dayOf(db, TODAY));

    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
    expect(screen.queryByTestId('workout-exercise-Leg press 45°')).not.toBeOnTheScreen();
    expect(screen.queryByText('Feito')).not.toBeOnTheScreen();
    expect(screen.queryByText('Não concluído')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Continuar treino' }));

    // Through the summary, so back leads there, then the exercise the workout is on.
    expect(mockPush.mock.calls).toEqual([[`/workout/${id}`], [`/workout/${id}/exercise/0`]]);
  });

  it('opens the analysis from the chart button of an ended workout, and has none for the one in progress', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = endedWorkout(db, routineId, at(11, 26, 18, 20), 42);
    await renderDay(db, dayOf(db, '2026-11-26'));

    await fireEvent.press(screen.getByRole('button', { name: 'Ver análise deste treino' }));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenLastCalledWith(`/analysis/workout/${id}`);
    // The button sits beside the title: the title still opens the workout, on its own touch target.
    await fireEvent.press(screen.getByRole('button', { name: 'Ficha A, variação A1' }));
    expect(mockPush).toHaveBeenLastCalledWith(`/workout/${id}`);

    await screen.unmount();
    startTestWorkout(db, { routineId, now: at(11, 30, 18, 0) });
    await renderDay(db, dayOf(db, TODAY));

    expect(screen.getByRole('button', { name: 'Continuar treino' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Ver análise deste treino' })).toBeNull();
  });

  it('offers the analysis of a workout that was not concluded too, and none on the other entries', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = endedWorkout(db, routineId, at(11, 26, 18, 20), 10, 1);
    await renderDay(db, dayOf(db, '2026-11-26'));

    await fireEvent.press(screen.getByRole('button', { name: 'Ver análise deste treino' }));
    expect(mockPush).toHaveBeenLastCalledWith(`/analysis/workout/${id}`);

    await screen.unmount();
    await renderDay(db, dayOf(db, '2026-12-03'));
    expect(screen.queryByRole('button', { name: 'Ver análise deste treino' })).toBeNull();
  });

  it('shows a planned future day with the estimate and the exercises, and no button', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    // The routine starts on 30/11: seen from the day before, that day is a future one.
    const future = dayOf(db, '2026-11-30', '2026-11-29');
    const [entry] = future.entries;
    if (entry?.kind !== 'planned') throw new Error('Expected a planned future day');
    await renderDay(db, future, '2026-11-29');

    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
    expect(screen.getByText('planejado')).toBeOnTheScreen();
    expect(screen.getByText(formatMinutes(entry.estimatedSeconds))).toBeOnTheScreen();
    // Each group once among the groups of the day, and once more as the tag of each of its exercises.
    expect(screen.getAllByText('Quadríceps')).toHaveLength(2);
    expect(screen.getAllByText('Costas')).toHaveLength(3);
    expect(screen.getAllByText('Bíceps')).toHaveLength(2);
    for (const name of ['Leg press 45°', 'Remada curvada com barra', 'Rosca direta com barra']) {
      expect(screen.getByText(name)).toBeOnTheScreen();
    }
    // Four exercises of one warm-up and two work sets: a small dumbbell per set.
    expect(screen.getAllByTestId('mini-plate', { includeHiddenElements: true })).toHaveLength(12);
    expect(screen.getAllByText('1 aquec. + 2 trab.')).toHaveLength(4);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('shows the start card of the Treinos tab when the planned day is today (mockup 191)', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderDay(db, dayOf(db, TODAY));

    // The whole B2 card: the header inside it and "Não fui hoje" at its foot, nothing above it.
    const card = within(screen.getByTestId('planned-card'));
    expect(card.getByText('Programada para hoje')).toBeOnTheScreen();
    expect(screen.getAllByText('Programada para hoje')).toHaveLength(1);
    expect(card.getByRole('button', { name: 'Não fui hoje' })).toBeOnTheScreen();
    expect(screen.queryByText('planejado')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Começar treino' }));

    expect(mockPush).toHaveBeenCalledWith({ pathname: '/workout/review', params: { routineId } });
  });

  it('shows an absence with "Desfazer falta", and undoes it', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    registerAbsence(db, '2026-11-26', routineId, TODAY);
    const notify = jest.spyOn(workoutHook, 'notifyWorkoutsChanged');
    await renderDay(db, dayOf(db, '2026-11-26'));

    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
    // The absence card of the Treinos tab (mockup 167, D33): "Não fui" on another day.
    const card = within(screen.getByTestId('absence-card'));
    expect(card.getByText('Não fui')).toBeOnTheScreen();
    expect(screen.queryByText('Não fui hoje')).not.toBeOnTheScreen();
    expect(card.getByText('Passou para o próximo dia')).toBeOnTheScreen();
    expect(screen.queryByText('A ficha passou para o dia seguinte.')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Desfazer falta' }));

    expect(dayOf(db, '2026-11-26').entries).toEqual([]);
    expect(screen.getByText('Falta desfeita')).toBeOnTheScreen();
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('says "Não fui hoje" on the absence of today, as the Treinos tab', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    registerAbsence(db, TODAY, routineId, TODAY);
    await renderDay(db, dayOf(db, TODAY));

    expect(within(screen.getByTestId('absence-card')).getByText('Não fui hoje')).toBeOnTheScreen();
  });

  it('undoes the absence once when the button is pressed twice', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    registerAbsence(db, '2026-11-26', routineId, TODAY);
    const notify = jest.spyOn(workoutHook, 'notifyWorkoutsChanged');
    await renderDay(db, dayOf(db, '2026-11-26'));
    const button = screen.getByRole('button', { name: 'Desfazer falta' });

    await fireEvent.press(button);
    await fireEvent.press(button);

    expect(notify).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText('Falta desfeita')).toHaveLength(1);
  });

  it('reports a failure to undo the absence and tells nothing else', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    registerAbsence(db, '2026-11-26', routineId, TODAY);
    const notify = jest.spyOn(workoutHook, 'notifyWorkoutsChanged');
    const day = dayOf(db, '2026-11-26');
    // The write fails while the day, read before, still renders.
    const broken = new Proxy(db, {
      get: (target, key, receiver) =>
        key === 'update'
          ? () => {
              throw new Error('boom');
            }
          : Reflect.get(target, key, receiver),
    });
    await renderDay(broken, day);

    await fireEvent.press(screen.getByRole('button', { name: 'Desfazer falta' }));

    expect(screen.queryByText('Falta desfeita')).not.toBeOnTheScreen();
    expect(notify).not.toHaveBeenCalled();
    expect(listErrors(db)[0]?.action).toBe('desfazer falta');
  });

  it('shows rest on a day with nothing, with the extra line only on a past day', async () => {
    const db = seededDb();
    await renderDay(db, { date: '2026-11-28', entries: [] });

    expect(screen.getByText('descanso')).toBeOnTheScreen();
    expect(screen.getByTestId('rest-icon')).toBeOnTheScreen();
    expect(screen.getByText('Nada foi registrado neste dia.')).toBeOnTheScreen();
    expect(screen.queryByText(/Lançar treino/)).not.toBeOnTheScreen();
  });

  it.each(['2026-11-30', '2026-12-02'])(
    'shows only rest on %s, today or a future day',
    async (date) => {
      const db = seededDb();
      await renderDay(db, { date, entries: [] });

      expect(screen.getByText('descanso')).toBeOnTheScreen();
      expect(screen.getByTestId('rest-icon')).toBeOnTheScreen();
      expect(screen.queryByText('Nada foi registrado neste dia.')).not.toBeOnTheScreen();
    },
  );

  it('offers "Lançar treino neste dia" on a past day with an absence, for the routine that was missed', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    saveTestRoutine(db, {
      name: 'Ficha C',
      variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
    });
    registerAbsence(db, '2026-11-26', routineId, TODAY);
    await renderDay(db, dayOf(db, '2026-11-26'));

    // Under "Desfazer falta", not instead of it.
    expect(screen.getByRole('button', { name: 'Desfazer falta' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Lançar treino neste dia' }));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/workout/review',
      params: { date: '2026-11-26', routineId },
    });
  });

  it('launches for the first active routine when the routine of the absence was archived', async () => {
    const db = seededDb();
    const archived = saveTestRoutine(db);
    const active = saveTestRoutine(db, {
      name: 'Ficha C',
      variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
    });
    registerAbsence(db, '2026-11-26', archived, TODAY);
    archiveRoutine(db, archived);
    await renderDay(db, dayOf(db, '2026-11-26'));

    expect(screen.getByRole('button', { name: 'Desfazer falta' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Lançar treino neste dia' }));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/workout/review',
      params: { date: '2026-11-26', routineId: active },
    });
  });

  it('offers no launch on an absence whose routine was archived when no routine is active', async () => {
    const db = seededDb();
    const archived = saveTestRoutine(db);
    registerAbsence(db, '2026-11-26', archived, TODAY);
    archiveRoutine(db, archived);
    await renderDay(db, dayOf(db, '2026-11-26'));

    expect(screen.getByRole('button', { name: 'Desfazer falta' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Lançar treino neste dia' })).not.toBeOnTheScreen();
  });

  it('keeps the title of a workout a touch target of at least 44', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    endedWorkout(db, routineId, at(11, 26, 18, 20), 42);
    await renderDay(db, dayOf(db, '2026-11-26'));

    expect(screen.getByRole('button', { name: 'Ficha A, variação A1' })).toHaveStyle({
      minHeight: 44,
    });
  });

  it('offers "Lançar treino neste dia" on a past day with nothing, for the first active routine', async () => {
    const db = seededDb();
    const first = saveTestRoutine(db);
    saveTestRoutine(db, {
      name: 'Ficha C',
      variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
    });
    await renderDay(db, { date: '2026-11-28', entries: [] });

    expect(screen.getByText('Nada foi registrado neste dia.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Lançar treino neste dia' }));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/workout/review',
      params: { date: '2026-11-28', routineId: first },
    });
  });

  it('offers no "Lançar treino neste dia" on an absence of today', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    registerAbsence(db, TODAY, routineId, TODAY);
    await renderDay(db, dayOf(db, TODAY));

    expect(screen.getByRole('button', { name: 'Desfazer falta' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Lançar treino neste dia' })).not.toBeOnTheScreen();
  });

  it('offers no "Lançar treino neste dia" on a past day with nothing and no active routine', async () => {
    const db = seededDb();
    await renderDay(db, { date: '2026-11-28', entries: [] });

    expect(screen.getByText('Nada foi registrado neste dia.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Lançar treino neste dia' })).not.toBeOnTheScreen();
  });

  it('offers no "Lançar treino neste dia" on a past day that has a workout', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    endedWorkout(db, routineId, at(11, 26, 18, 20), 42);
    await renderDay(db, dayOf(db, '2026-11-26'));

    expect(screen.queryByRole('button', { name: 'Lançar treino neste dia' })).not.toBeOnTheScreen();
  });

  it.each([
    ['today', TODAY],
    ['a future day', '2026-12-02'],
  ])('offers no "Lançar treino neste dia" on %s, with a routine at hand', async (_name, date) => {
    const db = seededDb();
    saveTestRoutine(db);
    await renderDay(db, { date, entries: [] });

    expect(screen.queryByRole('button', { name: 'Lançar treino neste dia' })).not.toBeOnTheScreen();
  });

  it('shows both workouts of a day with two', async () => {
    const db = seededDb();
    const routineA = saveTestRoutine(db);
    const routineC = saveTestRoutine(db, {
      name: 'Ficha C',
      variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
    });
    endedWorkout(db, routineA, at(11, 24, 8, 0), 42);
    // Older data: a version that allowed two workouts on a day.
    const second = withSecondWorkoutOn(db, '2026-11-24', () =>
      startTestWorkout(db, { routineId: routineC, now: at(11, 24, 19, 0) }),
    );
    const setIds = (getWorkout(db, second)?.exercises ?? []).flatMap((item) =>
      item.sets.map((set) => set.id),
    );
    completeSet(
      db,
      setIds[0] ?? '',
      { kind: 'warmup', loadGrams: 20_000, reps: 12 },
      at(11, 24, 19, 5),
    );
    finishWorkout(db, second);
    await renderDay(db, dayOf(db, '2026-11-24'));

    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
    expect(screen.getByText('Ficha C')).toBeOnTheScreen();
    expect(screen.getByText('Feito')).toBeOnTheScreen();
    expect(screen.getByText('Não concluído')).toBeOnTheScreen();
    expect(screen.getByText('42 min')).toBeOnTheScreen();
    expect(screen.getByText('08:00 – 08:42')).toBeOnTheScreen();
    expect(screen.getByText('5 min')).toBeOnTheScreen();
    expect(screen.getByText('19:00 – 19:05')).toBeOnTheScreen();
    expect(screen.getByTestId('workout-exercise-Leg press 45°')).toBeOnTheScreen();
    // The second one only has a warm-up done: its exercise waits in the card.
    expect(screen.queryByTestId('workout-exercise-Voador')).not.toBeOnTheScreen();
    expect(screen.getByText('Nenhum exercício feito.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '1 exercício não feito' })).toBeOnTheScreen();
  });

  it('shows each planned exercise in up to two lines with its group tag (mockup 217)', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    const future = dayOf(db, '2026-11-30', '2026-11-29');
    await renderDay(db, future, '2026-11-29');
    expect(
      within(screen.getByTestId('planned-exercise-title-0')).getByText('Quadríceps'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('planned-exercise-title-0-name')).toHaveProp('numberOfLines', 2);
  });

  it('opens the whole name when the cut name is tapped (mockup 223)', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    await renderDay(db, dayOf(db, '2026-11-30', '2026-11-29'), '2026-11-29');
    await measureLines(`planned-exercise-title-0-measure`, 3);
    await fireEvent.press(screen.getByTestId('planned-exercise-title-0-name'));
    expect(screen.getByText('EXERCÍCIO')).toBeOnTheScreen();
  });

  it('does nothing when the name is not cut (mockup 223)', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    await renderDay(db, dayOf(db, '2026-11-30', '2026-11-29'), '2026-11-29');
    await measureLines(`planned-exercise-title-0-measure`, 1);
    await fireEvent.press(screen.getByTestId('planned-exercise-title-0-name'));
    expect(screen.queryByText('EXERCÍCIO')).not.toBeOnTheScreen();
  });

  describe('the whole routine name of a cut title (mockup 223)', () => {
    it('opens on a long press of the title of a done workout, which opens it on a tap', async () => {
      const db = seededDb();
      const ended = endedWorkout(db, saveTestRoutine(db), at(11, 26, 18, 20), 42);
      await renderDay(db, dayOf(db, '2026-11-26'));
      await measureLines(`day-workout-title-${ended}-measure`, 3);
      await fireEvent(screen.getByLabelText(/^Ficha A/), 'longPress');
      expect(screen.getByText('FICHA')).toBeOnTheScreen();
    });

    it('opens on a tap of the title of the planned routine', async () => {
      const db = seededDb();
      saveTestRoutine(db);
      await renderDay(db, dayOf(db, '2026-11-30', '2026-11-29'), '2026-11-29');
      await measureLines('day-planned-title-measure', 3);
      await fireEvent.press(screen.getByText('Ficha A'));
      expect(screen.getByText('FICHA')).toBeOnTheScreen();
    });

    it('opens on a tap of the title of an absence', async () => {
      const db = seededDb();
      registerAbsence(db, '2026-11-26', saveTestRoutine(db), TODAY);
      await renderDay(db, dayOf(db, '2026-11-26'));
      await measureLines('absence-title-measure', 3);
      await fireEvent.press(screen.getByText('Ficha A'));
      expect(screen.getByText('FICHA')).toBeOnTheScreen();
    });

    it('does nothing on a whole title', async () => {
      const db = seededDb();
      registerAbsence(db, '2026-11-26', saveTestRoutine(db), TODAY);
      await renderDay(db, dayOf(db, '2026-11-26'));
      await measureLines('absence-title-measure', 1);
      await fireEvent.press(screen.getByText('Ficha A'));
      expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
    });
  });

  it('writes a planned estimate of an hour or more in hours and minutes', async () => {
    const db = seededDb();
    // 12 sets of 60 s and 11 rests of 600 s: 122 min.
    saveTestRoutine(db, { restSeconds: 600 });
    await renderDay(db, dayOf(db, TODAY));
    expect(screen.getByText('2 h 2 min')).toBeOnTheScreen();
  });
});

describe('DayView: the groups of a planned day (mockup 249, Calendário › Dia)', () => {
  it('draws the frame of a group around its cards, with no grip and no ⌄', async () => {
    const db = seededDb();
    const draft = routineDraft(db);
    const variation = draft.variations[0]!;
    saveTestRoutine(db, {
      ...draft,
      variations: [
        {
          ...variation,
          exercises: variation.exercises.map((exercise, index) =>
            index === 1 || index === 2
              ? { ...exercise, group: { key: 1, kind: 'bi_set' as const } }
              : exercise,
          ),
        },
        ...draft.variations.slice(1),
      ],
    });
    await renderDay(db, dayOf(db, '2026-11-30', '2026-11-29'), '2026-11-29');
    const frame = within(screen.getByTestId('group-frame'));
    expect(frame.getByTestId('planned-exercise-title-1')).toBeOnTheScreen();
    expect(frame.getByTestId('planned-exercise-title-2')).toBeOnTheScreen();
    expect(frame.queryByTestId('planned-exercise-title-0')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Arrastar o/ })).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Bi-set, 2 exercícios · sem descanso')).toBeOnTheScreen();
  });
});
