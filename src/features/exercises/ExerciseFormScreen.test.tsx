import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { BackHandler } from 'react-native';

import {
  archiveExercise,
  getExercise,
  listExercises,
  saveExercise,
} from '@/db/repositories/exercises';
import { listMuscleGroups } from '@/db/repositories/muscleGroups';
import { archiveRoutine, getRoutineDraft, saveRoutine } from '@/db/repositories/routines';
import { finishWorkout } from '@/db/repositories/workoutLifecycle';
import { completeSet, getWorkout } from '@/db/repositories/workouts';
import { seedDatabase } from '@/db/seed';
import { createTestDb } from '@/db/testing/createTestDb';
import type { Db } from '@/db/types';
import type { RoutineDraft, RoutineExerciseDraft } from '@/domain/routines/types';
import { listErrors } from '@/errors/errorLog';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { startTestWorkout } from '@/testing/workoutFixtures';

import ExerciseFormScreen from './ExerciseFormScreen';
import * as exercisesHook from './useExercises';

const mockBack = jest.fn();
let mockParams: { id?: string; name?: string } = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));

beforeEach(() => {
  mockBack.mockReset();
  mockParams = {};
});

function seededDb(): Db {
  const db = createTestDb();
  seedDatabase(db);
  return db;
}

function find(db: Db, name: string) {
  const found = listExercises(db).find((item) => item.name === name);
  if (!found) throw new Error(`Exercise not found: ${name}`);
  return found;
}

function inRoutine(db: Db, name: string): RoutineExerciseDraft {
  const found = find(db, name);
  return {
    exerciseId: found.id,
    exerciseName: found.name,
    groupName: found.group.name,
    sets: [{ kind: 'work', loadGrams: 50000, reps: 10 }],
  };
}

function routineDraft(name: string, variations: string[][], db: Db): RoutineDraft {
  return {
    name,
    restSeconds: 60,
    recurrence: { type: 'rest_days', restDays: 3 },
    startDate: '2026-11-30',
    variations: variations.map((names) => ({
      exercises: names.map((exerciseName) => inRoutine(db, exerciseName)),
    })),
  };
}

describe('ExerciseFormScreen: new exercise', () => {
  it('creates an exercise measured by time', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseFormScreen />, { db });

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Prancha');
    await fireEvent.press(screen.getByRole('radio', { name: 'Tempo' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Abdômen' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(find(db, 'Prancha').measure).toBe('time');
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Exercício salvo')).toBeOnTheScreen();
  });

  it('creates an exercise measured by repetitions unless "Tempo" is chosen', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseFormScreen />, { db });

    expect(screen.getByText('Como se mede')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Repetições' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Tempo' })).not.toBeChecked();

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Rosca teste');
    await fireEvent.press(screen.getByRole('button', { name: 'Bíceps' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(find(db, 'Rosca teste').measure).toBe('reps');
  });

  it('creates an exercise with "Peso total" unless "Cada lado" is chosen', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseFormScreen />, { db });

    expect(screen.getByText('Tipo de carga')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Peso total' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Cada lado' })).not.toBeChecked();
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Rosca teste');
    await fireEvent.press(screen.getByRole('button', { name: 'Bíceps' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(getExercise(db, find(db, 'Rosca teste').id)?.loadType).toBe('total');

    await screen.unmount();
    await renderWithProviders(<ExerciseFormScreen />, { db });
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Remada unilateral');
    await fireEvent.press(screen.getByRole('radio', { name: 'Cada lado' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Costas' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(getExercise(db, find(db, 'Remada unilateral').id)?.loadType).toBe('per_side');
  });

  it('shows "Tipo de carga" under "Como se mede", also for an exercise by time', async () => {
    await renderWithProviders(<ExerciseFormScreen />, { db: seededDb() });

    const labels = screen.getAllByText(/^(Como se mede|Tipo de carga)$/);
    expect(labels.map((label) => label.props.children)).toEqual(['Como se mede', 'Tipo de carga']);
    await fireEvent.press(screen.getByRole('radio', { name: 'Tempo' }));

    expect(screen.getByText('Tipo de carga')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Peso total' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Cada lado' })).toBeOnTheScreen();
  });

  it('explains "Cada lado" under the choice and says nothing for "Peso total"', async () => {
    await renderWithProviders(<ExerciseFormScreen />, { db: seededDb() });
    const sentence = 'Você anota o peso de um lado só; o app conta em dobro no trabalho.';
    expect(screen.queryByText(sentence)).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Cada lado' }));
    expect(screen.getByText(sentence)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Peso total' }));
    expect(screen.queryByText(sentence)).not.toBeOnTheScreen();
  });

  it('requires a name', async () => {
    const db = seededDb();
    const before = listExercises(db).length;
    await renderWithProviders(<ExerciseFormScreen />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByText('Informe o nome do exercício.')).toBeOnTheScreen();
    expect(listExercises(db)).toHaveLength(before);
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('shows the 13 groups plus "Outro"', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseFormScreen />, { db });

    const groups = within(screen.getByTestId('group-picker'))
      .getAllByRole('button')
      .map((chip) => within(chip).getByText(/.+/).props.children as string);
    expect(groups).toHaveLength(14);
    expect(groups.slice(0, 3)).toEqual(['Peito', 'Costas', 'Ombros']);
    expect(groups.slice(-2)).toEqual(['Lombar', 'Outro']);
  });

  it('shows a user-created group before "Outro"', async () => {
    const db = seededDb();
    saveExercise(db, { name: 'Cadeira adutora', group: { newName: 'Adutores' } });
    await renderWithProviders(<ExerciseFormScreen />, { db });

    const groups = within(screen.getByTestId('group-picker'))
      .getAllByRole('button')
      .map((chip) => within(chip).getByText(/.+/).props.children as string);
    expect(groups.slice(-2)).toEqual(['Adutores', 'Outro']);
  });

  it('asks for a group before saving', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseFormScreen />, { db });

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Cadeira adutora');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByText('Escolha um grupo muscular.')).toBeOnTheScreen();
    expect(listExercises(db).find((item) => item.name === 'Cadeira adutora')).toBeUndefined();
  });

  it('asks for the new group name when "Outro" is chosen', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseFormScreen />, { db });
    expect(screen.queryByLabelText('Nome do grupo')).not.toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Cadeira adutora');
    await fireEvent.press(screen.getByRole('button', { name: 'Outro' }));
    expect(screen.getByLabelText('Nome do grupo')).toBeOnTheScreen();
    expect(
      screen.getByText('Digite o nome do grupo. Ele será criado ao salvar o exercício.'),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(screen.getByText('Informe o nome do grupo.')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('creates the new group together with the exercise', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseFormScreen />, { db });

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Cadeira adutora');
    await fireEvent.press(screen.getByRole('button', { name: 'Outro' }));
    await fireEvent.changeText(screen.getByLabelText('Nome do grupo'), 'Adutores');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    const saved = find(db, 'Cadeira adutora');
    expect(saved.group).toMatchObject({ name: 'Adutores', isBuiltin: false });
    expect(listMuscleGroups(db)).toHaveLength(14);
  });

  it('saves and goes back with a toast', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseFormScreen />, { db });

    await fireEvent.changeText(screen.getByLabelText('Nome'), '  Exercício   de teste ');
    await fireEvent.press(screen.getByRole('button', { name: 'Peito' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(find(db, 'Exercício de teste').group.name).toBe('Peito');
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Exercício salvo')).toBeOnTheScreen();
  });

  it('shows the repository message when the name already exists', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseFormScreen />, { db });

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'voador');
    await fireEvent.press(screen.getByRole('button', { name: 'Peito' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByText('Já existe um exercício com esse nome.')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('starts with the name from the route, if any', async () => {
    mockParams = { name: 'Cadeira adutora' };
    await renderWithProviders(<ExerciseFormScreen />, { db: seededDb() });

    expect(screen.getByLabelText('Nome').props.value).toBe('Cadeira adutora');
    expect(screen.getByText('Novo exercício')).toBeOnTheScreen();
  });

  it('has no three-dots menu', async () => {
    await renderWithProviders(<ExerciseFormScreen />, { db: seededDb() });
    expect(screen.queryByLabelText('Mais opções')).not.toBeOnTheScreen();
  });

  it('reports an unexpected error and keeps the form open', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const db = seededDb();
    await renderWithProviders(<ExerciseFormScreen />, { db });
    // Only the first write fails: recording the error in the log goes through the database too.
    jest.spyOn(db, 'transaction').mockImplementationOnce(() => {
      throw new Error('disk full');
    });

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Cadeira adutora');
    await fireEvent.press(screen.getByRole('button', { name: 'Peito' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(listErrors(db)[0]?.message).toBe('disk full');
    expect(mockBack).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});

describe('ExerciseFormScreen: existing exercise', () => {
  async function renderEditing(db: Db, name = 'Voador') {
    const exercise = find(db, name);
    mockParams = { id: exercise.id };
    await renderWithProviders(<ExerciseFormScreen />, { db });
    return exercise;
  }

  it('shows the saved name and group', async () => {
    await renderEditing(seededDb());

    expect(screen.getByText('Editar exercício')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nome').props.value).toBe('Voador');
    expect(screen.getByRole('button', { name: 'Peito' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Costas' })).not.toBeSelected();
  });

  it('starts a new exercise on "Repetições" and an edit on the stored measure', async () => {
    const db = seededDb();
    const plank = saveExercise(db, {
      name: 'Prancha',
      group: { id: find(db, 'Voador').group.id },
      measure: 'time',
    });

    await renderEditing(db, 'Voador');
    expect(screen.getByRole('radio', { name: 'Repetições' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Tempo' })).not.toBeChecked();

    await screen.unmount();
    mockParams = { id: plank.id };
    await renderWithProviders(<ExerciseFormScreen />, { db });
    expect(screen.getByRole('radio', { name: 'Tempo' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Repetições' })).not.toBeChecked();
  });

  it('saves the changed measure of an existing exercise', async () => {
    const db = seededDb();
    const exercise = await renderEditing(db);

    await fireEvent.press(screen.getByRole('radio', { name: 'Tempo' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(getExercise(db, exercise.id)?.measure).toBe('time');
    expect(screen.getByText('Exercício salvo')).toBeOnTheScreen();
  });

  it('asks before leaving after only the measure changed', async () => {
    await renderEditing(seededDb());

    await fireEvent.press(screen.getByRole('radio', { name: 'Tempo' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(screen.getByText('Sair sem salvar?')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('does not ask when the measure goes back to the stored one', async () => {
    await renderEditing(seededDb());

    await fireEvent.press(screen.getByRole('radio', { name: 'Tempo' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Repetições' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('starts an edit on the stored load type and explains "Cada lado" only for it', async () => {
    const db = seededDb();
    const exercise = find(db, 'Remada curvada com barra');
    saveExercise(db, {
      id: exercise.id,
      name: exercise.name,
      group: { id: exercise.group.id },
      loadType: 'per_side',
    });
    await renderEditing(db, 'Remada curvada com barra');
    const sentence = 'Você anota o peso de um lado só; o app conta em dobro no trabalho.';

    expect(screen.getByRole('radio', { name: 'Cada lado' })).toBeChecked();
    expect(screen.getByText(sentence)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Peso total' }));
    expect(screen.queryByText(sentence)).not.toBeOnTheScreen();
  });

  it('saves the changed load type of an existing exercise and leaves its planned loads as they are', async () => {
    const db = seededDb();
    const draft = routineDraft('Ficha A', [['Remada curvada com barra']], db);
    const routine = saveRoutine(db, {
      draft: {
        ...draft,
        variations: draft.variations.map((variation) => ({
          exercises: variation.exercises.map((item) => ({
            ...item,
            sets: [{ kind: 'work' as const, loadGrams: 80_000, reps: 10 }],
          })),
        })),
      },
    });
    const exercise = await renderEditing(db, 'Remada curvada com barra');

    await fireEvent.press(screen.getByRole('radio', { name: 'Cada lado' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(getExercise(db, exercise.id)?.loadType).toBe('per_side');
    const planned = getRoutineDraft(db, routine.id)?.draft.variations[0]?.exercises[0];
    expect(planned?.loadType).toBe('per_side');
    expect(planned?.sets[0]?.loadGrams).toBe(80_000);
    expect(screen.getByText('Exercício salvo')).toBeOnTheScreen();
  });

  it('asks before leaving after only the load type changed', async () => {
    await renderEditing(seededDb());

    await fireEvent.press(screen.getByRole('radio', { name: 'Cada lado' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(screen.getByText('Sair sem salvar?')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('does not ask when the load type goes back to the stored one', async () => {
    await renderEditing(seededDb());

    await fireEvent.press(screen.getByRole('radio', { name: 'Cada lado' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Peso total' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('saves the changes and goes back with a toast', async () => {
    const db = seededDb();
    const exercise = await renderEditing(db);

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Voador máquina');
    await fireEvent.press(screen.getByRole('button', { name: 'Ombros' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(getExercise(db, exercise.id)).toMatchObject({
      name: 'Voador máquina',
      group: { name: 'Ombros' },
    });
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Exercício salvo')).toBeOnTheScreen();
  });

  it('asks before leaving with unsaved changes', async () => {
    await renderEditing(seededDb());

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Voador máquina');
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(screen.getByText('Sair sem salvar?')).toBeOnTheScreen();
    expect(screen.getByText('Sair')).toBeOnTheScreen();
    expect(screen.getByText('Continuar editando')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Continuar editando'));
    expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Nome').props.value).toBe('Voador máquina');
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('leaves without saving when the user confirms', async () => {
    const db = seededDb();
    const exercise = await renderEditing(db);

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Voador máquina');
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    await fireEvent.press(screen.getByText('Sair'));

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(getExercise(db, exercise.id)?.name).toBe('Voador');
  });

  it('asks the same question on the hardware back button', async () => {
    const addListener = jest.spyOn(BackHandler, 'addEventListener');
    await renderEditing(seededDb());
    const pressHardwareBack = (): boolean => {
      const handlers = addListener.mock.calls.map(([, handler]) => handler);
      const latest = handlers[handlers.length - 1];
      return latest?.({ type: 'hardwareBackPress', timeStamp: 0 }) ?? false;
    };

    // Nothing changed yet: the system handles the button.
    expect(addListener).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Voador máquina');
    let handled = false;
    await act(async () => {
      handled = pressHardwareBack();
    });

    expect(handled).toBe(true);
    expect(screen.getByText('Sair sem salvar?')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
    addListener.mockRestore();
  });

  it('goes back without asking when nothing changed', async () => {
    await renderEditing(seededDb());

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('does not ask again after saving', async () => {
    await renderEditing(seededDb());

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Voador máquina');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
  });

  it('archives from the menu with an undo toast', async () => {
    const db = seededDb();
    const exercise = await renderEditing(db);

    await fireEvent.press(screen.getByLabelText('Mais opções'));
    await fireEvent.press(screen.getByText('Arquivar'));

    expect(getExercise(db, exercise.id)?.archivedAt).not.toBeNull();
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Exercício arquivado')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Desfazer'));
    expect(getExercise(db, exercise.id)?.archivedAt).toBeNull();
  });

  it('keeps the exercise reactivated, and reports no failed write, when telling the other screens fails', async () => {
    const db = seededDb();
    const exercise = await renderEditing(db);
    await fireEvent.press(screen.getByLabelText('Mais opções'));
    await fireEvent.press(screen.getByText('Arquivar'));
    jest.spyOn(exercisesHook, 'notifyExercisesChanged').mockImplementationOnce(() => {
      throw new Error('listener failed');
    });

    await expect(fireEvent.press(screen.getByText('Desfazer'))).rejects.toThrow('listener failed');

    expect(getExercise(db, exercise.id)?.archivedAt).toBeNull();
    expect(listErrors(db)).toHaveLength(0);
    expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
    jest.restoreAllMocks();
  });

  it('says "Exercício reativado" after undoing the archive of an exercise', async () => {
    const db = seededDb();
    await renderEditing(db);
    await fireEvent.press(screen.getByLabelText('Mais opções'));
    await fireEvent.press(screen.getByText('Arquivar'));
    expect(screen.getByText('Exercício arquivado')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Desfazer'));

    expect(screen.queryByText('Exercício arquivado')).not.toBeOnTheScreen();
    expect(screen.getByText('Exercício reativado')).toBeOnTheScreen();
    expect(screen.getByTestId('toast-icon', { includeHiddenElements: true }).props.className).toBe(
      'lucide lucide-check',
    );
  });

  it('reports a failed archive and a failed undo through the shared hook', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const db = seededDb();
    const exercise = await renderEditing(db);
    // Only the first write fails: recording the error in the log goes through the database too.
    jest.spyOn(db, 'transaction').mockImplementationOnce(() => {
      throw new Error('disk full');
    });

    await fireEvent.press(screen.getByLabelText('Mais opções'));
    await fireEvent.press(screen.getByText('Arquivar'));

    expect(listErrors(db)[0]).toMatchObject({ message: 'disk full', action: 'arquivar exercício' });
    expect(getExercise(db, exercise.id)?.archivedAt).toBeNull();
    expect(mockBack).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Mais opções'));
    await fireEvent.press(screen.getByText('Arquivar'));
    expect(getExercise(db, exercise.id)?.archivedAt).not.toBeNull();
    jest.spyOn(db, 'transaction').mockImplementationOnce(() => {
      throw new Error('locked');
    });

    await fireEvent.press(screen.getByText('Desfazer'));

    expect(listErrors(db)[0]).toMatchObject({
      message: 'locked',
      action: 'desfazer arquivamento',
    });
    expect(getExercise(db, exercise.id)?.archivedAt).not.toBeNull();
    consoleError.mockRestore();
  });

  it('asks before archiving with unsaved changes, and archives when the user leaves', async () => {
    const db = seededDb();
    const exercise = await renderEditing(db);

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Voador máquina');
    await fireEvent.press(screen.getByLabelText('Mais opções'));
    await fireEvent.press(screen.getByText('Arquivar'));

    expect(screen.getByText('Sair sem salvar?')).toBeOnTheScreen();
    expect(getExercise(db, exercise.id)?.archivedAt).toBeNull();
    expect(mockBack).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Sair'));

    expect(getExercise(db, exercise.id)).toMatchObject({ name: 'Voador' });
    expect(getExercise(db, exercise.id)?.archivedAt).not.toBeNull();
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Exercício arquivado')).toBeOnTheScreen();
  });

  it('keeps editing, without archiving, when the user cancels the archive question', async () => {
    const db = seededDb();
    const exercise = await renderEditing(db);

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Voador máquina');
    await fireEvent.press(screen.getByLabelText('Mais opções'));
    await fireEvent.press(screen.getByText('Arquivar'));
    await fireEvent.press(screen.getByText('Continuar editando'));

    expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
    expect(getExercise(db, exercise.id)?.archivedAt).toBeNull();
    expect(screen.getByLabelText('Nome').props.value).toBe('Voador máquina');
    expect(mockBack).not.toHaveBeenCalled();

    // A later "Voltar" still leaves without archiving.
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    await fireEvent.press(screen.getByText('Sair'));
    expect(getExercise(db, exercise.id)?.archivedAt).toBeNull();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('shows where the exercise is used', async () => {
    const db = seededDb();
    saveRoutine(db, {
      draft: routineDraft('Ficha A', [['Voador', 'Barra fixa'], ['Voador']], db),
    });
    await renderEditing(db);

    expect(screen.getByText('Usado em Ficha A (variações A1 e A2)')).toBeOnTheScreen();
  });

  it('shows the names of the variations where the exercise is used', async () => {
    const db = seededDb();
    const draft = routineDraft('Ficha A', [['Voador', 'Barra fixa'], ['Voador']], db);
    saveRoutine(db, {
      draft: {
        ...draft,
        variations: draft.variations.map((variation, index) => ({
          ...variation,
          name: index === 0 ? 'Foco peito' : 'Foco costas',
        })),
      },
    });
    await renderEditing(db);

    expect(
      screen.getByText('Usado em Ficha A (variações Foco peito e Foco costas)'),
    ).toBeOnTheScreen();
  });

  it('says in how many workouts the exercise was done, in singular and plural', async () => {
    const db = seededDb();
    const routineId = saveRoutine(db, { draft: routineDraft('Ficha A', [['Voador']], db) }).id;
    mockParams = { id: find(db, 'Voador').id };
    const none = await renderWithProviders(<ExerciseFormScreen />, { db });
    expect(screen.queryByText(/Feito em/)).not.toBeOnTheScreen();
    await none.unmount();

    const workoutDone = (day: number) => {
      const startedAt = new Date(2026, 10, day, 18, 0).getTime();
      const id = startTestWorkout(db, { routineId, now: startedAt });
      const set = getWorkout(db, id)?.exercises[0]?.sets[0];
      if (!set) throw new Error('The workout has no set');
      completeSet(db, set.id, { kind: 'work', loadGrams: 50_000, reps: 10 }, startedAt + 60_000);
      finishWorkout(db, id);
    };
    workoutDone(10);
    const first = await renderWithProviders(<ExerciseFormScreen />, { db });
    expect(screen.getByText('Feito em 1 treino.')).toBeOnTheScreen();
    await first.unmount();

    workoutDone(12);
    await renderWithProviders(<ExerciseFormScreen />, { db });
    expect(screen.getByText('Feito em 2 treinos.')).toBeOnTheScreen();
    // The line comes after "Usado em ...".
    expect(screen.getByText('Usado em Ficha A')).toBeOnTheScreen();
  });

  it('says how many workouts even when no routine has the exercise any more', async () => {
    const db = seededDb();
    const routineId = saveRoutine(db, { draft: routineDraft('Ficha A', [['Voador']], db) }).id;
    const startedAt = new Date(2026, 10, 10, 18, 0).getTime();
    const workoutId = startTestWorkout(db, { routineId, now: startedAt });
    const set = getWorkout(db, workoutId)?.exercises[0]?.sets[0];
    if (!set) throw new Error('The workout has no set');
    completeSet(db, set.id, { kind: 'work', loadGrams: 50_000, reps: 10 }, startedAt + 60_000);
    finishWorkout(db, workoutId);
    archiveRoutine(db, routineId);
    await renderEditing(db);

    expect(screen.queryByText(/Usado em/)).not.toBeOnTheScreen();
    expect(screen.getByText('Feito em 1 treino.')).toBeOnTheScreen();
  });

  it('says nothing about use when no routine has the exercise', async () => {
    await renderEditing(seededDb());
    expect(screen.queryByText(/Usado em/)).not.toBeOnTheScreen();
  });

  it('explains what renaming does and where archiving is', async () => {
    await renderEditing(seededDb());
    expect(
      screen.getByText(
        'Mudar o nome ou o grupo vale para todo o histórico deste exercício. Para tirá-lo das listas sem perder o histórico, use "Arquivar" no menu de três pontos.',
      ),
    ).toBeOnTheScreen();
  });

  it('keeps an archived exercise archived when it is only edited', async () => {
    const db = seededDb();
    const exercise = find(db, 'Voador');
    archiveExercise(db, exercise.id);
    mockParams = { id: exercise.id };
    await renderWithProviders(<ExerciseFormScreen />, { db });

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Voador máquina');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(getExercise(db, exercise.id)?.archivedAt).not.toBeNull();
  });
});
