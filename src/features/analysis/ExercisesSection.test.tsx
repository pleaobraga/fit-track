import { act, fireEvent, screen, within } from '@testing-library/react-native';

import * as analysisQueries from '@/db/repositories/analysisQueries';
import { archiveExercise, saveExercise } from '@/db/repositories/exercises';
import { listMuscleGroups } from '@/db/repositories/muscleGroups';
import type { Db } from '@/db/types';
import { listErrors } from '@/errors/errorLog';
import { finishTestWorkout } from '@/testing/analysisFixtures';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { exerciseId, saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import { notifyWorkoutsChanged } from '../workout/useWorkout';
import { ExercisesSection } from './ExercisesSection';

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

const set = { kind: 'work', loadGrams: 80_000, reps: 10 } as const;

/**
 * Two workouts of "Ficha A": on 26/11 the first variation does Leg press 45° and Remada curvada
 * com barra; on 28/11 the second one does Agachamento livre and the first one Leg press 45° again
 * on 29/11. Leg press: 2 workouts, last on 29/11; Remada: 1, on 26/11; Agachamento: 1, on 28/11.
 */
function someWorkouts() {
  const db = seededDb();
  const routineId = saveTestRoutine(db);
  finishTestWorkout(db, {
    routineId,
    start: new Date(2026, 10, 26, 18),
    done: [
      { exercise: 'Leg press 45°', sets: [set] },
      { exercise: 'Remada curvada com barra', sets: [set] },
    ],
  });
  finishTestWorkout(db, {
    routineId,
    variationIndex: 1,
    start: new Date(2026, 10, 28, 18),
    done: [{ exercise: 'Agachamento livre', sets: [set] }],
  });
  finishTestWorkout(db, {
    routineId,
    start: new Date(2026, 10, 29, 18),
    done: [{ exercise: 'Leg press 45°', sets: [set] }],
  });
  return { db, routineId };
}

function rowIds(): string[] {
  return screen
    .queryAllByTestId(/^analysis-exercise-row-/)
    .map((row) => String(row.props.testID).replace('analysis-exercise-row-', ''));
}

/** The ids of the exercises called `names`, in that order, to compare with the rows. */
function idsOf(db: Db, ...names: string[]): string[] {
  return names.map((name) => exerciseId(db, name));
}

describe('ExercisesSection', () => {
  it('lists the exercises that have workouts, by name, with group and count', async () => {
    const { db } = someWorkouts();
    await renderWithProviders(<ExercisesSection />, { db });

    expect(rowIds()).toEqual(
      idsOf(db, 'Agachamento livre', 'Leg press 45°', 'Remada curvada com barra'),
    );
    const leg = within(
      screen.getByTestId(`analysis-exercise-row-${exerciseId(db, 'Leg press 45°')}`),
    );
    expect(leg.getByText('Quadríceps')).toBeOnTheScreen();
    expect(leg.getByText('2 treinos · última vez em 29/11')).toBeOnTheScreen();
    const remada = within(
      screen.getByTestId(`analysis-exercise-row-${exerciseId(db, 'Remada curvada com barra')}`),
    );
    expect(remada.getByText('Costas')).toBeOnTheScreen();
    expect(remada.getByText('1 treino · última vez em 26/11')).toBeOnTheScreen();
    expect(screen.queryByText('Puxada alta pela frente')).not.toBeOnTheScreen();
  });

  it('does not count a workout with only a warm-up, and leaves out an exercise done only so', async () => {
    const { db, routineId } = someWorkouts();
    finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 11, 1, 9),
      done: [
        { exercise: 'Leg press 45°', sets: [{ kind: 'warmup', loadGrams: 40_000, reps: 12 }] },
        {
          exercise: 'Rosca direta com barra',
          sets: [{ kind: 'warmup', loadGrams: 10_000, reps: 12 }],
        },
      ],
    });
    await renderWithProviders(<ExercisesSection />, { db });

    expect(rowIds()).toEqual(
      idsOf(db, 'Agachamento livre', 'Leg press 45°', 'Remada curvada com barra'),
    );
    expect(screen.getByText('2 treinos · última vez em 29/11')).toBeOnTheScreen();
    expect(screen.queryByText('Rosca direta com barra')).not.toBeOnTheScreen();
  });

  it('lists an archived exercise that has workouts', async () => {
    const { db } = someWorkouts();
    archiveExercise(db, exerciseId(db, 'Remada curvada com barra'));
    await renderWithProviders(<ExercisesSection />, { db });

    expect(screen.getByText('Remada curvada com barra')).toBeOnTheScreen();
  });

  it('filters by name or group, ignoring accents, and opens the evolution of the pressed exercise', async () => {
    const { db } = someWorkouts();
    await renderWithProviders(<ExercisesSection />, { db });
    const input = screen.getByPlaceholderText('Buscar exercício');

    await fireEvent.changeText(input, 'AGACHAMENTO');
    expect(rowIds()).toEqual(idsOf(db, 'Agachamento livre'));

    await fireEvent.changeText(input, 'quadriceps');
    expect(rowIds()).toEqual(idsOf(db, 'Agachamento livre', 'Leg press 45°'));

    await fireEvent.changeText(input, 'costas remada');
    expect(rowIds()).toEqual(idsOf(db, 'Remada curvada com barra'));

    await fireEvent.press(
      screen.getByTestId(`analysis-exercise-row-${exerciseId(db, 'Remada curvada com barra')}`),
    );
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(
      `/analysis/exercise/${exerciseId(db, 'Remada curvada com barra')}`,
    );
  });

  it('marks the match of the search in the name', async () => {
    const { db } = someWorkouts();
    await renderWithProviders(<ExercisesSection />, { db });

    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'leg');

    expect(screen.getByText('Leg')).toBeOnTheScreen();
  });

  it('shows the empty state with no exercise done', async () => {
    await renderWithProviders(<ExercisesSection />);

    expect(screen.getByText('Nenhum exercício feito ainda')).toBeOnTheScreen();
    expect(
      screen.getByText('Os exercícios aparecem aqui depois do primeiro treino.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Nenhum exercício encontrado')).not.toBeOnTheScreen();
  });

  it('has its own text for a search with no match', async () => {
    const { db } = someWorkouts();
    await renderWithProviders(<ExercisesSection />, { db });
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'zzz');

    expect(screen.getByText('Nenhum exercício encontrado')).toBeOnTheScreen();
    expect(screen.queryByText('Nenhum exercício feito ainda')).not.toBeOnTheScreen();
  });

  it('does not list an exercise that was never done', async () => {
    const db = seededDb();
    saveExercise(db, { name: 'Supino reto', group: { newName: 'Peito' } });
    await renderWithProviders(<ExercisesSection />, { db });

    expect(screen.queryByText('Supino reto')).not.toBeOnTheScreen();
    expect(screen.getByText('Nenhum exercício feito ainda')).toBeOnTheScreen();
  });

  it('reads the exercises once when it opens, and searches them without reading again', async () => {
    const { db } = someWorkouts();
    const read = jest.spyOn(analysisQueries, 'listAnalysisExercises');
    await renderWithProviders(<ExercisesSection />, { db });
    expect(read).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledWith(db);

    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'leg');
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), '');

    expect(read).toHaveBeenCalledTimes(1);
  });

  it('reads again when a workout changes', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderWithProviders(<ExercisesSection />, { db });
    expect(screen.getByText('Nenhum exercício feito ainda')).toBeOnTheScreen();

    finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 10, 26, 18),
      done: [{ exercise: 'Leg press 45°', sets: [set] }],
    });
    await act(async () => notifyWorkoutsChanged());

    expect(screen.getByText('Leg press 45°')).toBeOnTheScreen();
    expect(screen.queryByText('Nenhum exercício feito ainda')).not.toBeOnTheScreen();
  });

  describe('muscle group chips', () => {
    const chipLabels = () =>
      within(screen.getByTestId('group-filter'))
        .getAllByRole('button')
        .map((chip) => within(chip).getByText(/.+/).props.children as string);
    const chip = (label: string) => within(screen.getByTestId('group-filter')).getByText(label);

    it('shows the muscle group chips under the search, "Todos" first and selected', async () => {
      const { db } = someWorkouts();
      await renderWithProviders(<ExercisesSection />, { db });

      const groups = listMuscleGroups(db).map((group) => group.name);
      expect(chipLabels()).toEqual(['Todos', ...groups]);
      expect(chipLabels().slice(0, 3)).toEqual(['Todos', 'Peito', 'Costas']);
      const todos = within(screen.getByTestId('group-filter')).getAllByRole('button')[0];
      expect(todos?.props.accessibilityState).toEqual({ selected: true });
      // Under the search: the field comes before the strip in the tree.
      const inOrder = screen.getAllByTestId(/^(group-filter|analysis-exercise-list)$/);
      expect(inOrder.map((node) => node.props.testID)).toEqual([
        'group-filter',
        'analysis-exercise-list',
      ]);
    });

    it('lists only the exercises of the chosen group, and all of them again on "Todos"', async () => {
      const { db } = someWorkouts();
      await renderWithProviders(<ExercisesSection />, { db });

      await fireEvent.press(chip('Quadríceps'));
      expect(rowIds()).toEqual(idsOf(db, 'Agachamento livre', 'Leg press 45°'));

      await fireEvent.press(chip('Costas'));
      expect(rowIds()).toEqual(idsOf(db, 'Remada curvada com barra'));

      await fireEvent.press(chip('Todos'));
      expect(rowIds()).toEqual(
        idsOf(db, 'Agachamento livre', 'Leg press 45°', 'Remada curvada com barra'),
      );
    });

    it('combines the chosen group with the search', async () => {
      const { db } = someWorkouts();
      await renderWithProviders(<ExercisesSection />, { db });

      await fireEvent.press(chip('Quadríceps'));
      await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'leg');
      expect(rowIds()).toEqual(idsOf(db, 'Leg press 45°'));

      // The search matches an exercise of another group, which the chosen group hides.
      await fireEvent.changeText(screen.getByPlaceholderText('Buscar exercício'), 'remada');
      expect(rowIds()).toEqual([]);
      expect(screen.getByText('Nenhum exercício encontrado')).toBeOnTheScreen();
    });

    it('keeps an archived exercise with workouts under its group', async () => {
      const { db } = someWorkouts();
      const [remada] = idsOf(db, 'Remada curvada com barra');
      archiveExercise(db, remada ?? '');
      await renderWithProviders(<ExercisesSection />, { db });

      await fireEvent.press(chip('Costas'));

      expect(rowIds()).toEqual([remada]);
    });

    it('says "Nenhum exercício encontrado" for a group with no exercise done', async () => {
      const { db } = someWorkouts();
      await renderWithProviders(<ExercisesSection />, { db });

      await fireEvent.press(chip('Peito'));

      expect(rowIds()).toEqual([]);
      expect(screen.getByText('Nenhum exercício encontrado')).toBeOnTheScreen();
      expect(screen.queryByText('Nenhum exercício feito ainda')).not.toBeOnTheScreen();
    });

    it('shows the chips and the empty state with no exercise done', async () => {
      await renderWithProviders(<ExercisesSection />);

      expect(chipLabels()[0]).toBe('Todos');
      expect(screen.getByText('Nenhum exercício feito ainda')).toBeOnTheScreen();
    });
  });

  it('reports a failed read and leaves the list empty', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(analysisQueries, 'listAnalysisExercises').mockImplementation(() => {
      throw new Error('disk full');
    });
    const { db } = await renderWithProviders(<ExercisesSection />);

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(listErrors(db as Db)[0]).toMatchObject({
      message: 'disk full',
      screen: 'Análises',
      action: 'carregar exercícios',
    });
    expect(screen.getByText('Nenhum exercício feito ainda')).toBeOnTheScreen();
  });
});
