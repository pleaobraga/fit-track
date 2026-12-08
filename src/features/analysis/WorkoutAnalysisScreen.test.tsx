import { act, fireEvent, screen } from '@testing-library/react-native';

import * as analysisQueries from '@/db/repositories/analysisQueries';
import { saveExercise } from '@/db/repositories/exercises';
import { createPlace, setWorkoutPlace } from '@/db/repositories/places';
import { setWorkoutTimes } from '@/db/repositories/pastWorkouts';
import { deleteWorkout } from '@/db/repositories/workoutLifecycle';
import { completeSet, getWorkout } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import type { SetValues } from '@/db/repositories/workouts';
import { listErrors } from '@/errors/errorLog';
import { finishTestWorkout, type DoneExercise } from '@/testing/analysisFixtures';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { exerciseDraft, saveTestRoutine, seededDb, workSet } from '@/testing/routineFixtures';
import { launchTestPastWorkout, startTestWorkout } from '@/testing/workoutFixtures';
import { colors } from '@/theme/tokens';

import { notifyWorkoutsChanged } from '../workout/useWorkout';
import WorkoutAnalysisScreen from './WorkoutAnalysisScreen';
import { measureLines } from '@/testing/cutText';

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: { id?: string } = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush, back: mockBack }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

beforeEach(() => {
  mockPush.mockReset();
  mockBack.mockReset();
  mockParams = {};
});
afterEach(() => jest.restoreAllMocks());

const LEG_PRESS = 'Leg press 45°';
const REMADA = 'Remada curvada com barra';
const PUXADA = 'Puxada alta pela frente';
const ROSCA = 'Rosca direta com barra';

const kg = (value: number) => value * 1000;

/** A warm-up (never counted) and two work sets of ten reps with the load. */
function threeSets(load: number): SetValues[] {
  return [
    { kind: 'warmup', loadGrams: kg(20), reps: 12 },
    { kind: 'work', loadGrams: kg(load), reps: 10 },
    { kind: 'work', loadGrams: kg(load), reps: 10 },
  ];
}

/** Every set of "Ficha A, variação A1" done, in the order of the list, the loads in kg per exercise. */
function wholeA1(
  db: Db,
  routineId: string,
  start: Date,
  loads: [number, number, number, number],
): string {
  const names = [LEG_PRESS, REMADA, PUXADA, ROSCA];
  return finishTestWorkout(db, {
    routineId,
    start,
    done: names.map((exercise, index) => ({ exercise, sets: threeSets(loads[index] ?? 0) })),
  });
}

async function renderAnalysis(db: Db, id: string) {
  mockParams = { id };
  return renderWithProviders(<WorkoutAnalysisScreen />, { db });
}

/** The rows of both lists, "label, value", in the order drawn: by exercise, then by group. */
function rowLabels(): string[] {
  return screen
    .getAllByLabelText(/, [\d.]+ kg$|, \d+ (minuto|segundo)/)
    .map((row) => String(row.props.accessibilityLabel));
}

function barWidths(): unknown[] {
  return screen.getAllByTestId('work-bar').map((bar) => bar.props.style);
}

const TIMED_LINE = 'Séries por tempo não entram no trabalho (carga × repetições).';

describe('WorkoutAnalysisScreen', () => {
  it('shows the duration against the estimate and the total work against the previous time', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    // Work: (90 + 45 + 36 + 18) × 20 = 3.780 kg; the next one (100 + 50 + 40 + 20) × 20 = 4.200 kg.
    wholeA1(db, routineId, new Date(2026, 10, 19, 18, 20), [90, 45, 36, 18]);
    const id = wholeA1(db, routineId, new Date(2026, 10, 26, 18, 20), [100, 50, 40, 20]);

    await renderAnalysis(db, id);

    expect(screen.getByText('Análise do treino')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
    expect(screen.getByText('Feito')).toBeOnTheScreen();
    expect(screen.queryByText('concluído')).not.toBeOnTheScreen();
    expect(screen.getByText('quinta, 26 de novembro')).toBeOnTheScreen();
    const link = screen.getByRole('button', { name: 'Ver as séries deste treino' });
    expect(screen.getByTestId('sets-link-icon', { includeHiddenElements: true })).toHaveProp(
      'stroke',
      colors.accent,
    );
    expect(link).toBeOnTheScreen();
    expect(screen.getByText('Duração')).toBeOnTheScreen();
    // Twelve sets, one a minute: 18:20 to 18:31. The estimate: 12 × 60 s of sets and 11 × 60 s of rest.
    expect(screen.getByText('11 min')).toBeOnTheScreen();
    // The time on one line and, under it, how far it was from the estimate (mockup 196, option 1).
    expect(screen.getByText('18:20 – 18:31')).toBeOnTheScreen();
    expect(screen.getByText('12 min a menos que o previsto')).toBeOnTheScreen();
    // Less time is better: green.
    expect(screen.getByText('12 min a menos')).toHaveStyle({ color: colors.up });
    expect(screen.queryByText(/previsto 23 min/)).toBeNull();
    expect(screen.getByText('Trabalho total')).toBeOnTheScreen();
    expect(screen.getByText('4.200 kg')).toBeOnTheScreen();
    expect(screen.getByText('420 kg a mais que na A1 anterior')).toBeOnTheScreen();
    // The amount and "a mais" in green (mockup 180).
    expect(screen.getByText('420 kg a mais')).toHaveStyle({ color: colors.up });
    expect(screen.queryByText(TIMED_LINE)).toBeNull();
  });

  it('compares with the previous time first, each row opening its analysis (mockup 195)', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    wholeA1(db, routineId, new Date(2026, 10, 19, 18, 20), [90, 45, 36, 18]);
    const id = wholeA1(db, routineId, new Date(2026, 10, 26, 18, 20), [100, 50, 40, 20]);

    await renderAnalysis(db, id);

    const section = screen.getByText('COMPARADO COM 19/11');
    const lists = screen.getByText('Trabalho por exercício');
    // The new part comes before the lists of today, which keep no difference.
    const order = screen
      .getAllByText(/^(COMPARADO COM 19\/11|Trabalho por exercício)$/)
      .map((node) => node.props.children);
    expect(order).toEqual(['COMPARADO COM 19/11', 'Trabalho por exercício']);
    expect(section).toBeOnTheScreen();
    expect(lists).toBeOnTheScreen();

    // Costas: (45 + 36) × 20 = 1.620 kg → (50 + 40) × 20 = 1.800 kg.
    await fireEvent.press(screen.getByTestId('changes-group-Costas'));
    expect(mockPush).toHaveBeenLastCalledWith(
      expect.stringMatching(/^\/analysis\/group\/.+\?place=none$/),
    );

    await fireEvent.press(screen.getByLabelText(/^Remada curvada com barra, 100 kg a mais/));
    expect(mockPush).toHaveBeenLastCalledWith(expect.stringMatching(/^\/analysis\/exercise\/.+/));

    await fireEvent.press(screen.getByRole('button', { name: 'Ver a evolução da Ficha A' }));
    expect(mockPush).toHaveBeenLastCalledWith(
      `/analysis/routine/${routineId}?variation=0&place=none&from=${id}`,
    );
  });

  it('draws the two facts one under the other, each with its note beside the figure (mockup 179, option 2)', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    wholeA1(db, routineId, new Date(2026, 10, 19, 18, 20), [100, 50, 40, 20]);
    const id = wholeA1(db, routineId, new Date(2026, 10, 26, 18, 20), [90, 45, 36, 18]);

    await renderAnalysis(db, id);

    expect(screen.getByTestId('analysis-facts')).toHaveStyle({ flexDirection: 'column' });
    for (const tile of screen.getAllByTestId('fact-tile')) {
      expect(tile).toHaveStyle({ flexDirection: 'row' });
    }
    // Less work than the previous time: the amount and "a menos" in red.
    expect(screen.getByText('420 kg a menos')).toHaveStyle({ color: colors.danger });
    expect(screen.getByText('420 kg a menos que na A1 anterior')).toBeOnTheScreen();
  });

  it('draws the routine name at 26 pt, on two lines at most', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = wholeA1(db, routineId, new Date(2026, 10, 26, 18, 20), [100, 50, 40, 20]);

    await renderAnalysis(db, id);

    const name = screen.getByText('Ficha A');
    expect(name).toHaveStyle({ fontSize: 26, lineHeight: 30 });
    expect(name.props.numberOfLines).toBe(2);
  });

  it('shows the place under the status line, and nothing for a workout without place', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const placed = wholeA1(db, routineId, new Date(2026, 10, 26, 18, 20), [100, 50, 40, 20]);
    const plain = wholeA1(db, routineId, new Date(2026, 10, 27, 18, 20), [100, 50, 40, 20]);
    setWorkoutPlace(db, placed, createPlace(db, 'Smart Fit Centro').id);

    const first = await renderAnalysis(db, placed);
    expect(screen.getByLabelText('Local: Smart Fit Centro')).toBeOnTheScreen();
    expect(screen.getByText('Smart Fit Centro')).toBeOnTheScreen();
    // The title stays the workout's, without the place.
    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
    await first.unmount();

    await renderAnalysis(db, plain);
    expect(screen.queryByLabelText(/^Local:/)).not.toBeOnTheScreen();
  });

  it('compares the work with the previous time at the same place', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const smart = createPlace(db, 'Smart Fit Centro');
    const blue = createPlace(db, 'Bluefit Savassi');
    // Work: 1.000 kg at Smart Fit, 800 kg at Bluefit, then 1.200 kg at Smart Fit.
    const first = wholeA1(db, routineId, new Date(2026, 10, 20, 18, 20), [25, 10, 10, 5]);
    const second = wholeA1(db, routineId, new Date(2026, 10, 22, 18, 20), [20, 10, 5, 5]);
    const third = wholeA1(db, routineId, new Date(2026, 10, 24, 18, 20), [30, 15, 10, 5]);
    setWorkoutPlace(db, first, smart.id);
    setWorkoutPlace(db, second, blue.id);
    setWorkoutPlace(db, third, smart.id);

    await renderAnalysis(db, third);

    expect(screen.getByText('1.200 kg')).toBeOnTheScreen();
    expect(screen.getByText('200 kg a mais que na A1 anterior')).toBeOnTheScreen();
    expect(screen.queryByText('400 kg a mais que na A1 anterior')).not.toBeOnTheScreen();
  });

  it('says "primeira vez neste local" when the variation was only done elsewhere, and "primeira vez sem local" for a workout without place', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const smart = createPlace(db, 'Smart Fit Centro');
    const blue = createPlace(db, 'Bluefit Savassi');
    const elsewhere = wholeA1(db, routineId, new Date(2026, 10, 20, 18, 20), [25, 10, 10, 5]);
    const here = wholeA1(db, routineId, new Date(2026, 10, 22, 18, 20), [25, 10, 10, 5]);
    const none = wholeA1(db, routineId, new Date(2026, 10, 24, 18, 20), [25, 10, 10, 5]);
    setWorkoutPlace(db, elsewhere, blue.id);
    setWorkoutPlace(db, here, smart.id);

    const view = await renderAnalysis(db, here);
    expect(screen.getByText('primeira vez neste local')).toBeOnTheScreen();
    await view.unmount();

    // The workout without place only has places before it: no previous time without place.
    const other = await renderAnalysis(db, none);
    expect(screen.getByText('primeira vez sem local')).toBeOnTheScreen();
    await other.unmount();
  });

  it('keeps the sentences of today for a user who never uses places', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    wholeA1(db, routineId, new Date(2026, 10, 19, 18, 20), [90, 45, 36, 18]);
    const id = wholeA1(db, routineId, new Date(2026, 10, 26, 18, 20), [100, 50, 40, 20]);
    const lonely = finishTestWorkout(db, {
      routineId,
      variationIndex: 1,
      start: new Date(2026, 10, 27, 18, 5),
      done: [{ exercise: 'Agachamento livre', sets: threeSets(80) }],
    });

    const view = await renderAnalysis(db, id);
    expect(screen.getByText('420 kg a mais que na A1 anterior')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Local:/)).not.toBeOnTheScreen();
    await view.unmount();

    await renderAnalysis(db, lonely);
    expect(screen.getByText('primeira vez da A2')).toBeOnTheScreen();
    expect(screen.queryByText(/neste local|sem local/)).not.toBeOnTheScreen();
  });

  it('says "primeira vez da B2" with no earlier workout of the variation', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db, { name: 'Ficha B' });
    // An earlier workout of B1 does not count for B2.
    wholeA1(db, routineId, new Date(2026, 10, 19, 18, 20), [90, 45, 36, 18]);
    const id = finishTestWorkout(db, {
      routineId,
      variationIndex: 1,
      start: new Date(2026, 10, 26, 18, 5),
      done: [{ exercise: 'Agachamento livre', sets: threeSets(80) }],
    });

    await renderAnalysis(db, id);

    expect(screen.getByText('Ficha B')).toBeOnTheScreen();
    expect(screen.getByText('B2')).toBeOnTheScreen();
    expect(screen.getByText('primeira vez da B2')).toBeOnTheScreen();
  });

  it('lists the work per exercise in the order done and per group, with proportional bars', async () => {
    const db = seededDb();
    const id = finishTestWorkout(db, {
      start: new Date(2026, 10, 26, 18, 20),
      // Done out of the order of the list: Puxada, Leg press, Remada, Rosca.
      done: [
        { exercise: PUXADA, sets: threeSets(40) },
        { exercise: LEG_PRESS, sets: threeSets(100) },
        { exercise: REMADA, sets: threeSets(50) },
        { exercise: ROSCA, sets: threeSets(20) },
      ],
    });

    await renderAnalysis(db, id);

    expect(screen.getByText('Trabalho por exercício')).toBeOnTheScreen();
    expect(screen.getByText('Trabalho por grupo muscular')).toBeOnTheScreen();
    expect(rowLabels()).toEqual([
      `${PUXADA}, 800 kg`,
      `${LEG_PRESS}, 2.000 kg`,
      `${REMADA}, 1.000 kg`,
      `${ROSCA}, 400 kg`,
      // Costas: Puxada done first, then Remada.
      'Costas, 1.800 kg',
      'Quadríceps, 2.000 kg',
      'Bíceps, 400 kg',
    ]);
    const widths = barWidths();
    expect(widths).toHaveLength(7);
    // 800 / 2.000, 2.000 / 2.000, 1.000 / 2.000, 400 / 2.000; then 1.800, 2.000, 400 of 2.000.
    const expected = ['40%', '100%', '50%', '20%', '90%', '100%', '20%'];
    widths.forEach((style, index) => {
      expect(style).toEqual(
        expect.arrayContaining([expect.objectContaining({ width: expected[index] })]),
      );
    });
    expect(screen.getAllByTestId('work-bar')[1]).toHaveStyle({ backgroundColor: colors.accent });
  });

  it('shows an exercise with nothing done as "0 kg" without a bar', async () => {
    const db = seededDb();
    const id = finishTestWorkout(db, {
      start: new Date(2026, 10, 26, 18, 20),
      done: [{ exercise: LEG_PRESS, sets: threeSets(100) }],
    });

    await renderAnalysis(db, id);

    expect(screen.getByText('Não concluído')).toBeOnTheScreen();
    expect(screen.getByLabelText(`${REMADA}, 0 kg`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`${PUXADA}, 0 kg`)).toBeOnTheScreen();
    expect(screen.getByLabelText('Costas, 0 kg')).toBeOnTheScreen();
    // Leg press and Quadríceps are the only ones with a bar.
    expect(screen.getAllByTestId('work-bar')).toHaveLength(2);
  });

  describe('with a timed exercise', () => {
    /** "Ficha A" with Leg press and a plank, and the sets of the plank as given. */
    function plankWorkout(plank: DoneExercise['sets']): { db: Db; id: string } {
      const db = seededDb();
      const group = { newName: 'Abdômen' };
      const prancha = saveExercise(db, { name: 'Prancha', group, measure: 'time' }).id;
      const timedSet = { kind: 'work' as const, loadGrams: null, reps: null, seconds: 45 };
      const routineId = saveTestRoutine(db, {
        variations: [
          {
            exercises: [
              exerciseDraft(db, LEG_PRESS, [workSet]),
              {
                exerciseId: prancha,
                exerciseName: 'Prancha',
                groupName: 'Abdômen',
                sets: [timedSet, timedSet],
              },
            ],
          },
        ],
      });
      const id = finishTestWorkout(db, {
        routineId,
        start: new Date(2026, 10, 26, 18, 20),
        done: [
          { exercise: LEG_PRESS, sets: [{ kind: 'work', loadGrams: kg(100), reps: 10 }] },
          { exercise: 'Prancha', sets: plank },
        ],
      });
      return { db, id };
    }

    it('shows a timed exercise with its time and the line about timed sets', async () => {
      const { db, id } = plankWorkout([
        { kind: 'work', measure: 'time', loadGrams: 0, seconds: 45 },
        { kind: 'work', measure: 'time', loadGrams: 0, seconds: 25 },
      ]);

      await renderAnalysis(db, id);

      expect(screen.getByText('1:10')).toBeOnTheScreen();
      expect(screen.getByLabelText('Prancha, 1 minuto e 10 segundos')).toBeOnTheScreen();
      // The plank has no work and no group of its own in the work by group.
      expect(screen.queryByLabelText(/^Abdômen/)).toBeNull();
      expect(screen.getByText(TIMED_LINE)).toBeOnTheScreen();
      expect(screen.getByLabelText(`${LEG_PRESS}, 1.000 kg`)).toBeOnTheScreen();
    });

    it('does not mention timed sets when only a warm-up was done by time', async () => {
      const { db, id } = plankWorkout([
        { kind: 'warmup', measure: 'time', loadGrams: 0, seconds: 20 },
      ]);

      await renderAnalysis(db, id);

      expect(screen.getByLabelText('Prancha, 0 kg')).toBeOnTheScreen();
      expect(screen.queryByText(TIMED_LINE)).toBeNull();
    });
  });

  it('handles a workout where every load is zero', async () => {
    const db = seededDb();
    const id = finishTestWorkout(db, {
      start: new Date(2026, 10, 26, 18, 20),
      done: [
        { exercise: LEG_PRESS, sets: threeSets(0) },
        { exercise: REMADA, sets: threeSets(0) },
        { exercise: PUXADA, sets: threeSets(0) },
        { exercise: ROSCA, sets: threeSets(0) },
      ],
    });

    await renderAnalysis(db, id);

    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
    expect(screen.getAllByText('0 kg').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByLabelText(`${LEG_PRESS}, 0 kg`)).toBeOnTheScreen();
    expect(screen.queryByTestId('work-bar')).toBeNull();
    expect(screen.getByText('primeira vez da A1')).toBeOnTheScreen();
  });

  it('shows the incomplete mark and no invented duration for a workout without times', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const spy = jest.spyOn(Date, 'now').mockReturnValue(new Date(2026, 11, 1, 12).getTime());
    const id = launchTestPastWorkout(db, { routineId, date: '2026-11-20', today: '2026-12-01' });
    spy.mockRestore();
    const [first] = getWorkout(db, id)?.exercises[0]?.sets ?? [];
    completeSet(db, first?.id ?? '', { kind: 'work', loadGrams: kg(100), reps: 10 });

    await renderAnalysis(db, id);

    expect(screen.getByText('Não concluído')).toBeOnTheScreen();
    expect(screen.getByText('sexta, 20 de novembro')).toBeOnTheScreen();
    expect(screen.getByText('–')).toBeOnTheScreen();
    expect(screen.getByText('horário não informado')).toBeOnTheScreen();
    expect(screen.queryByText(/previsto/)).toBeNull();
    expect(screen.getAllByText('1.000 kg').length).toBeGreaterThanOrEqual(1);
  });

  it('opens the ended workout screen, a stack screen that goes back to the analysis', async () => {
    const db = seededDb();
    const id = wholeA1(db, saveTestRoutine(db), new Date(2026, 10, 26, 18, 20), [100, 50, 40, 20]);
    await renderAnalysis(db, id);

    await fireEvent.press(screen.getByRole('button', { name: 'Ver as séries deste treino' }));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(`/workout/${id}`);
  });

  it('goes back from the top bar', async () => {
    const db = seededDb();
    const id = wholeA1(db, saveTestRoutine(db), new Date(2026, 10, 26, 18, 20), [100, 50, 40, 20]);
    await renderAnalysis(db, id);

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  describe('for a workout that cannot be analysed', () => {
    it('goes back for a missing workout, once, and draws nothing', async () => {
      const db = seededDb();
      await renderAnalysis(db, 'does-not-exist');

      expect(mockBack).toHaveBeenCalledTimes(1);
      expect(screen.queryByText('Análise do treino')).toBeNull();

      // Reading again (focus, a change announced) does not send the user back a second time.
      await act(async () => notifyWorkoutsChanged());
      await act(async () => notifyWorkoutsChanged());
      expect(mockBack).toHaveBeenCalledTimes(1);
    });

    it('goes back for the workout in progress', async () => {
      const db = seededDb();
      const id = startTestWorkout(db, { now: new Date(2026, 10, 26, 18, 20).getTime() });
      await renderAnalysis(db, id);

      expect(mockBack).toHaveBeenCalledTimes(1);
      expect(screen.queryByText('Análise do treino')).toBeNull();
    });

    it('goes back once when the workout is deleted while the screen is open', async () => {
      const db = seededDb();
      const id = wholeA1(
        db,
        saveTestRoutine(db),
        new Date(2026, 10, 26, 18, 20),
        [100, 50, 40, 20],
      );
      await renderAnalysis(db, id);
      expect(mockBack).not.toHaveBeenCalled();

      deleteWorkout(db, id);
      await act(async () => notifyWorkoutsChanged());
      await act(async () => notifyWorkoutsChanged());

      expect(mockBack).toHaveBeenCalledTimes(1);
    });
  });

  it('reads again when the workout changes', async () => {
    const db = seededDb();
    const id = wholeA1(db, saveTestRoutine(db), new Date(2026, 10, 26, 18, 20), [100, 50, 40, 20]);
    await renderAnalysis(db, id);
    expect(screen.getByText('11 min')).toBeOnTheScreen();

    setWorkoutTimes(db, id, {
      startedAt: new Date(2026, 10, 26, 18, 20).getTime(),
      endedAt: new Date(2026, 10, 26, 19, 2).getTime(),
    });
    await act(async () => notifyWorkoutsChanged());

    expect(screen.getByText('42 min')).toBeOnTheScreen();
    expect(screen.getByText('18:20 – 19:02')).toBeOnTheScreen();
    expect(screen.getByText('19 min a mais que o previsto')).toBeOnTheScreen();
    // More time is worse: red.
    expect(screen.getByText('19 min a mais')).toHaveStyle({ color: colors.danger });
  });

  it('reads once on mount and reports a failed read once, keeping the way back', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const read = jest.spyOn(analysisQueries, 'getWorkoutAnalysis').mockImplementation(() => {
      throw new Error('disk full');
    });
    const db = seededDb();
    mockParams = { id: 'any-workout' };
    const { db: used } = await renderWithProviders(<WorkoutAnalysisScreen />, { db });

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(read).toHaveBeenCalledTimes(1);
    expect(listErrors(used)).toHaveLength(1);
    expect(listErrors(used)[0]).toMatchObject({
      message: 'disk full',
      screen: 'Análise do treino',
      action: 'carregar análise',
    });
    expect(mockBack).not.toHaveBeenCalled();
    // The page is not blank: the top bar is there and goes back.
    expect(screen.getByText('Análise do treino')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('reads the analysis once on mount', async () => {
    const read = jest.spyOn(analysisQueries, 'getWorkoutAnalysis');
    const db = seededDb();
    const id = wholeA1(db, saveTestRoutine(db), new Date(2026, 10, 26, 18, 20), [100, 50, 40, 20]);
    await renderAnalysis(db, id);

    expect(read).toHaveBeenCalledTimes(1);
  });

  it('opens the whole name on a tap of the cut title (mockup 223)', async () => {
    const db = seededDb();
    const id = wholeA1(db, saveTestRoutine(db), new Date(2026, 10, 26, 18, 20), [100, 50, 40, 20]);
    await renderAnalysis(db, id);
    await measureLines(`workout-analysis-title-measure`, 3);
    await fireEvent.press(screen.getByText('Ficha A'));
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
  });

  it('does nothing on a tap of a whole title (mockup 223)', async () => {
    const db = seededDb();
    const id = wholeA1(db, saveTestRoutine(db), new Date(2026, 10, 26, 18, 20), [100, 50, 40, 20]);
    await renderAnalysis(db, id);
    await measureLines(`workout-analysis-title-measure`, 1);
    await fireEvent.press(screen.getByText('Ficha A'));
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });
});
