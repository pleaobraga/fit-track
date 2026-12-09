import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { BackHandler, Keyboard } from 'react-native';

import {
  archiveExercise,
  getExercise,
  listExercises,
  saveExercise,
} from '@/db/repositories/exercises';
import { getMachineSettings, saveMachineSettings } from '@/db/repositories/machineSettings';
import { listMuscleGroups } from '@/db/repositories/muscleGroups';
import { createPlace } from '@/db/repositories/places';
import { archiveRoutine, getRoutineDraft, saveRoutine } from '@/db/repositories/routines';
import { finishWorkout } from '@/db/repositories/workoutLifecycle';
import { completeSet, getWorkout } from '@/db/repositories/workouts';
import { seedDatabase } from '@/db/seed';
import { createTestDb } from '@/db/testing/createTestDb';
import type { Db } from '@/db/types';
import type { RoutineDraft, RoutineExerciseDraft } from '@/domain/routines/types';
import { listErrors } from '@/errors/errorLog';
import { ACTION_CHANGE_GUARD_MS, footClock } from '@/features/workout/useFootGuard';
import { answerMeasureInWindow } from '@/testing/measureInWindow';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { scrollToOf } from '@/testing/scrollViewProbe';
import { colors } from '@/theme/tokens';
import { startTestWorkout } from '@/testing/workoutFixtures';

import ExerciseFormScreen from './ExerciseFormScreen';
import * as exercisesHook from './useExercises';
import { measureLines } from '@/testing/cutText';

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
  it('creates an exercise with default measure (reps) and load type (total), without showing those fields in the form', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseFormScreen />, { db });

    expect(screen.queryByText('Como se mede')).not.toBeOnTheScreen();
    expect(screen.queryByText('Tipo de carga')).not.toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Rosca teste');
    await fireEvent.press(screen.getByRole('button', { name: 'Bíceps' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    const created = getExercise(db, find(db, 'Rosca teste').id);
    expect(created?.measure).toBe('reps');
    expect(created?.loadType).toBe('total');
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Exercício salvo')).toBeOnTheScreen();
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

  it('draws a group you created like the others and "Outro" dashed with a plus (mockup 156 · Option 2)', async () => {
    const db = seededDb();
    saveExercise(db, { name: 'Cadeira adutora', group: { newName: 'Adutores' } });
    await renderWithProviders(<ExerciseFormScreen />, { db });

    const picker = within(screen.getByTestId('group-picker'));
    const own = picker.getByRole('button', { name: 'Adutores' });
    const builtin = picker.getByRole('button', { name: 'Lombar' });
    expect(own).not.toHaveStyle({ borderStyle: 'dashed' });
    expect(own).toHaveStyle({ borderColor: colors.line1 });
    expect(within(own).getByText('Adutores')).toHaveStyle({ color: colors.textSecondary });
    expect(builtin).toHaveStyle({ borderColor: colors.line1 });

    const other = picker.getByRole('button', { name: 'Outro' });
    expect(other).toHaveStyle({ borderStyle: 'dashed', borderColor: colors.accent });
    expect(within(other).getByTestId('chip-icon-plus', { includeHiddenElements: true })).toHaveProp(
      'stroke',
      colors.accent,
    );
  });

  it('asks for a group before saving', async () => {
    const db = seededDb();
    await renderWithProviders(<ExerciseFormScreen />, { db });

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Cadeira adutora');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByText('Escolha um grupo muscular.')).toBeOnTheScreen();
    expect(listExercises(db).find((item) => item.name === 'Cadeira adutora')).toBeUndefined();
  });

  describe('the name fields (mockup 222 · option 1, limit A)', () => {
    it('grows the exercise name with its text and stops typing at 60 characters', async () => {
      await renderWithProviders(<ExerciseFormScreen />, { db: seededDb() });
      const name = screen.getByLabelText('Nome');
      expect(name).toHaveProp('multiline', true);
      expect(name).toHaveProp('maxLength', 60);
    });

    it('never cuts a stored exercise name longer than the limit', async () => {
      const db = seededDb();
      const long = 'Extensão de tríceps unilateral na polia alta com corda'.padEnd(75, 'x');
      const saved = saveExercise(db, { name: long, group: { newName: 'Adutores' } });
      mockParams = { id: saved.id };
      await renderWithProviders(<ExerciseFormScreen />, { db });
      expect(screen.getByLabelText('Nome')).toHaveProp('maxLength', 75);
    });

    it('keeps the group name on one line and stops typing at 24 characters', async () => {
      await renderWithProviders(<ExerciseFormScreen />, { db: seededDb() });
      await fireEvent.press(screen.getByRole('button', { name: 'Outro' }));
      const group = screen.getByLabelText('Nome do grupo');
      expect(group).not.toHaveProp('multiline', true);
      expect(group).toHaveProp('maxLength', 24);
    });
  });

  describe('"+ Outro" with the keyboard open (mockup 222)', () => {
    // Jest's Keyboard has no `emit`: keep every listener registered and call them all.
    let handlers: Record<string, ((event: unknown) => void)[]> = {};
    beforeEach(() => {
      handlers = {};
      jest.spyOn(Keyboard, 'addListener').mockImplementation((name, handler) => {
        (handlers[name] ??= []).push(handler as (event: unknown) => void);
        return { remove: jest.fn() };
      });
    });
    afterEach(() => jest.restoreAllMocks());

    const showKeyboard = (screenY: number) =>
      act(() => {
        for (const handler of handlers.keyboardDidShow ?? []) {
          handler({ endCoordinates: { height: 300, screenY } });
        }
      });

    it('scrolls until the group field and its caption are above the keyboard', async () => {
      // The field and its caption take 500 to 580 in the window; the keyboard starts at 480.
      answerMeasureInWindow({ x: 0, y: 500, width: 300, height: 80 });
      await renderWithProviders(<ExerciseFormScreen />, { db: seededDb() });
      await fireEvent.press(screen.getByRole('button', { name: 'Outro' }));
      await showKeyboard(480);

      expect(scrollToOf('group-picker')).toHaveBeenLastCalledWith({
        y: 580 + 16 - 480,
        animated: true,
      });
    });

    it('counts how far the form is already scrolled', async () => {
      answerMeasureInWindow({ x: 0, y: 500, width: 300, height: 80 });
      await renderWithProviders(<ExerciseFormScreen />, { db: seededDb() });
      await fireEvent.scroll(screen.getByTestId('screen-scroll'), {
        nativeEvent: { contentOffset: { x: 0, y: 40 } },
      });
      await fireEvent.press(screen.getByRole('button', { name: 'Outro' }));
      await showKeyboard(480);

      expect(scrollToOf('group-picker')).toHaveBeenLastCalledWith({
        y: 40 + 580 + 16 - 480,
        animated: true,
      });
    });

    it('does not scroll when the field is already in view', async () => {
      answerMeasureInWindow({ x: 0, y: 200, width: 300, height: 80 });
      await renderWithProviders(<ExerciseFormScreen />, { db: seededDb() });
      // Jest's scroll view shares one `scrollTo` mock between tests.
      scrollToOf('group-picker').mockClear();
      await fireEvent.press(screen.getByRole('button', { name: 'Outro' }));
      await showKeyboard(480);

      expect(scrollToOf('group-picker')).not.toHaveBeenCalled();
    });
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

  it('preserves stored measure and load type when editing name or group (mockup 114 Option 2)', async () => {
    const db = seededDb();
    const exercise = find(db, 'Remada curvada com barra');
    saveExercise(db, {
      id: exercise.id,
      name: exercise.name,
      group: { id: exercise.group.id },
      measure: 'time',
      loadType: 'per_side',
    });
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
    await renderEditing(db, 'Remada curvada com barra');

    expect(screen.queryByText('Como se mede')).not.toBeOnTheScreen();
    expect(screen.queryByText('Tipo de carga')).not.toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Remada curvada livre');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(getExercise(db, exercise.id)).toMatchObject({
      name: 'Remada curvada livre',
      measure: 'time',
      loadType: 'per_side',
    });
    const planned = getRoutineDraft(db, routine.id)?.draft.variations[0]?.exercises[0];
    expect(planned?.loadType).toBe('per_side');
    expect(planned?.sets[0]?.loadGrams).toBe(80_000);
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

describe('ExerciseFormScreen: machine settings by place (mockup 204 · 1 and 2)', () => {
  const seat = { name: 'Altura do banco', value: '4' };
  const back = { name: 'Encosto', value: '2' };
  const grip = { name: 'Pegada', value: 'neutra' };

  beforeEach(() => {
    // Each press comes long after the last one: the sheet's foot ignores presses right after it changes.
    let tick = 0;
    jest.spyOn(footClock, 'now').mockImplementation(() => (tick += 2 * ACTION_CHANGE_GUARD_MS));
  });
  afterEach(() => jest.restoreAllMocks());

  function seed() {
    const db = seededDb();
    const row = find(db, 'Remada curvada com barra');
    const smartFit = createPlace(db, 'Smart Fit Centro').id;
    const bluefit = createPlace(db, 'Bluefit Savassi').id;
    return { db, row, smartFit, bluefit };
  }

  async function renderRow(db: Db) {
    mockParams = { id: find(db, 'Remada curvada com barra').id };
    await renderWithProviders(<ExerciseFormScreen />, { db });
  }

  async function saveSheet() {
    const buttons = screen.getAllByRole('button', { name: 'Salvar' });
    await fireEvent.press(buttons[buttons.length - 1] as never);
  }

  it('shows the default and each place with settings at the end of the form', async () => {
    const { db, row, smartFit } = seed();
    saveMachineSettings(db, {
      exerciseId: row.id,
      placeId: smartFit,
      settings: [seat, back, grip],
    });
    await renderRow(db);

    expect(screen.getByText('Ajustes do aparelho, por local')).toBeOnTheScreen();
    expect(screen.getByText('base dos locais novos')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Padrão: Altura do banco 4, Encosto 2, Pegada neutra',
      }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Smart Fit Centro: Altura do banco 4, Encosto 2, Pegada neutra',
      }),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Bluefit Savassi')).not.toBeOnTheScreen();
  });

  it('shows each row with how many settings it has, not the values (mockup 211)', async () => {
    const { db, row, smartFit } = seed();
    saveMachineSettings(db, { exerciseId: row.id, placeId: null, settings: [seat] });
    saveMachineSettings(db, {
      exerciseId: row.id,
      placeId: smartFit,
      settings: [seat, back, grip],
    });
    await renderRow(db);

    expect(screen.getByText('1 ajuste')).toBeOnTheScreen();
    expect(screen.getByText('3 ajustes')).toBeOnTheScreen();
    expect(screen.queryByText(/Altura do banco/)).not.toBeOnTheScreen();
  });

  it('shows "nenhum ajuste anotado" under "Padrão" for an exercise with none', async () => {
    const { db } = seed();
    await renderRow(db);
    expect(screen.getByRole('button', { name: 'Padrão: nenhum ajuste anotado' })).toBeOnTheScreen();
    expect(screen.getByText('nenhum ajuste anotado')).toBeOnTheScreen();
  });

  it('shows a place left empty with "nenhum ajuste neste local"', async () => {
    const { db, row, smartFit, bluefit } = seed();
    saveMachineSettings(db, { exerciseId: row.id, placeId: smartFit, settings: [seat, back] });
    saveMachineSettings(db, { exerciseId: row.id, placeId: bluefit, settings: [] });
    await renderRow(db);

    const empty = screen.getByRole('button', {
      name: 'Bluefit Savassi: nenhum ajuste neste local',
    });
    await fireEvent.press(empty);
    expect(screen.getByText('Nenhum ajuste anotado neste local.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Editar' })).toBeOnTheScreen();
    expect(screen.queryByText('Do padrão.')).not.toBeOnTheScreen();
  });

  it('has no such section for a new exercise', async () => {
    const db = seededDb();
    mockParams = {};
    await renderWithProviders(<ExerciseFormScreen />, { db });
    expect(screen.queryByText('Ajustes do aparelho, por local')).not.toBeOnTheScreen();
  });

  it('changes the default from its row without touching the places that have their own', async () => {
    const { db, row, smartFit, bluefit } = seed();
    saveMachineSettings(db, { exerciseId: row.id, placeId: smartFit, settings: [seat, back] });
    saveMachineSettings(db, { exerciseId: row.id, placeId: smartFit, settings: [seat] });
    saveMachineSettings(db, { exerciseId: row.id, placeId: bluefit, settings: [] });
    await renderRow(db);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Padrão: Altura do banco 4, Encosto 2' }),
    );
    expect(screen.getByText('Remada curvada com barra')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }));
    await fireEvent.changeText(screen.getByLabelText('Valor de Encosto'), '5');
    await saveSheet();
    await fireEvent.press(screen.getAllByRole('button', { name: 'Fechar' }).at(-1) as never);

    expect(getMachineSettings(db, row.id, null).settings).toEqual([seat, { ...back, value: '5' }]);
    expect(getMachineSettings(db, row.id, smartFit).settings).toEqual([seat]);
    expect(getMachineSettings(db, row.id, bluefit)).toEqual({
      settings: [],
      fromDefault: false,
      leftEmpty: true,
    });
    expect(
      screen.getByRole('button', { name: 'Padrão: Altura do banco 4, Encosto 5' }),
    ).toBeOnTheScreen();
  });

  it('opens the settings of a place from its row', async () => {
    const { db, row, smartFit } = seed();
    saveMachineSettings(db, { exerciseId: row.id, placeId: smartFit, settings: [seat] });
    await renderRow(db);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Smart Fit Centro: Altura do banco 4' }),
    );
    expect(screen.getByText('Remada curvada com barra · Smart Fit Centro')).toBeOnTheScreen();
  });

  it('leaves the form without asking after only the settings changed', async () => {
    const { db, row } = seed();
    await renderRow(db);

    await fireEvent.press(screen.getByRole('button', { name: 'Padrão: nenhum ajuste anotado' }));
    await fireEvent.changeText(screen.getByLabelText('Nome do ajuste'), 'Banco');
    await fireEvent.changeText(screen.getByLabelText('Valor de Banco'), '3');
    await saveSheet();
    expect(getMachineSettings(db, row.id, null).settings).toEqual([{ name: 'Banco', value: '3' }]);
    await fireEvent.press(screen.getAllByRole('button', { name: 'Fechar' }).at(-1) as never);

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('opens the whole name of a place with settings on a long press when it is cut (mockup 223)', async () => {
    const { db, row, smartFit } = seed();
    saveMachineSettings(db, { exerciseId: row.id, placeId: smartFit, settings: [seat] });
    await renderRow(db);
    await measureLines(`settings-place-name-${smartFit}-measure`, 2);
    await fireEvent(screen.getByRole('button', { name: /^Smart Fit Centro:/ }), 'longPress');
    expect(screen.getByText('LOCAL')).toBeOnTheScreen();
  });

  it('does nothing on a long press when the name of a place with settings is whole (mockup 223)', async () => {
    const { db, row, smartFit } = seed();
    saveMachineSettings(db, { exerciseId: row.id, placeId: smartFit, settings: [seat] });
    await renderRow(db);
    await measureLines(`settings-place-name-${smartFit}-measure`, 1);
    await fireEvent(screen.getByRole('button', { name: /^Smart Fit Centro:/ }), 'longPress');
    expect(screen.queryByText('LOCAL')).not.toBeOnTheScreen();
  });
});
