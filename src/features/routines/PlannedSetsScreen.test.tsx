import { act, fireEvent, screen } from '@testing-library/react-native';
import { useEffect } from 'react';

import { listExercises, saveExercise, setExerciseLoadType } from '@/db/repositories/exercises';
import { getRoutineDraft } from '@/db/repositories/routines';
import type { Db } from '@/db/types';
import type { RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';
import { deliverPickedIds } from '@/features/exercises/pickerResult';
import { colors } from '@/theme/tokens';
import { renderWithProviders } from '@/testing/renderWithProviders';
import {
  exerciseDraft,
  exerciseId,
  routineDraft,
  saveTestRoutine,
  seededDb,
  warmupSet,
  workSet,
} from '@/testing/routineFixtures';

import PlannedSetsScreen from './PlannedSetsScreen';
import { RoutineEditorProvider, useRoutineEditorContext } from './RoutineEditorContext';
import type { RoutineEditor } from './useRoutineEditor';

const mockBack = jest.fn();
const mockPush = jest.fn();
let mockParams: { id?: string; itemId?: string } = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: mockPush }),
  useLocalSearchParams: () => mockParams,
}));

beforeEach(() => {
  mockBack.mockReset();
  mockPush.mockReset();
  mockParams = {};
});

afterEach(() => jest.restoreAllMocks());

/** The editor of the provider, so a test can read the draft the screen is changing. */
let editor: RoutineEditor;
function CaptureEditor() {
  const current = useRoutineEditorContext();
  useEffect(() => {
    editor = current;
  });
  return null;
}

async function renderPlannedSets(
  db: ReturnType<typeof seededDb>,
  itemId: string,
  options: { routineId?: string } = {},
) {
  const id = options.routineId ?? saveTestRoutine(db);
  mockParams = { id, itemId };
  await renderWithProviders(
    <RoutineEditorProvider id={id}>
      <CaptureEditor />
      <PlannedSetsScreen />
    </RoutineEditorProvider>,
    { db },
  );
  return id;
}

/** "Abdominal infra" measured by time from now on, as a routine exercise with these sets. */
function timedExerciseDraft(db: Db, sets: SetDraft[]): RoutineExerciseDraft {
  const found = listExercises(db).find((item) => item.name === 'Abdominal infra');
  if (!found) throw new Error('fixture');
  saveExercise(db, {
    id: found.id,
    name: found.name,
    group: { id: found.group.id },
    measure: 'time',
  });
  return {
    exerciseId: found.id,
    exerciseName: found.name,
    groupName: found.group.name,
    measure: 'time',
    sets,
  };
}

function exercisesOfDraft(): RoutineExerciseDraft[] {
  return editor.draft.variations[editor.selectedVariation]?.exercises ?? [];
}

function setsOf(index: number) {
  return exercisesOfDraft()[index]?.sets ?? [];
}

/** Every text on the screen, in the order the tree renders it. */
function textsInOrder(): string[] {
  const texts: string[] = [];
  const visit = (node: unknown) => {
    if (typeof node === 'string') {
      texts.push(node);
    } else if (Array.isArray(node)) {
      node.forEach(visit);
    } else if (node && typeof node === 'object' && 'children' in node) {
      visit((node as { children: unknown }).children);
    }
  };
  visit(screen.toJSON());
  return texts;
}

describe('PlannedSetsScreen', () => {
  it('numbers warm-up and work sets separately', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');

    expect(screen.getByText('Aquecimento 1')).toBeOnTheScreen();
    expect(screen.getByText('Trabalho 1')).toBeOnTheScreen();
    expect(screen.getByText('Trabalho 2')).toBeOnTheScreen();
    expect(screen.queryByText('Aquecimento 2')).not.toBeOnTheScreen();
    expect(screen.queryByText('Trabalho 3')).not.toBeOnTheScreen();
  });

  it('titles the load column "Cada lado" for a per-side exercise, and names its fields so', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, {
      variations: [{ exercises: [exerciseDraft(db, 'Voador'), exerciseDraft(db, 'Barra fixa')] }],
    });
    setExerciseLoadType(db, exerciseId(db, 'Voador'), 'per_side');

    await renderPlannedSets(db, '0', { routineId: id });

    expect(screen.getByText('Cada lado')).toBeOnTheScreen();
    expect(screen.queryByText('Carga')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Carga de cada lado do Trabalho 1')).toBeOnTheScreen();
    expect(screen.getByLabelText('Carga de cada lado do Aquecimento 1')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Carga do Trabalho 1')).not.toBeOnTheScreen();
  });

  it('keeps "Carga" and "Carga do ..." for an exercise with the total weight', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');

    expect(screen.getByText('Carga')).toBeOnTheScreen();
    expect(screen.queryByText('Cada lado')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Carga do Trabalho 1')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Carga de cada lado do Trabalho 1')).not.toBeOnTheScreen();
  });

  it('accepts load with a comma', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');

    await fireEvent.changeText(screen.getByLabelText('Carga do Trabalho 1'), '62,5');

    expect(setsOf(0)[1]?.loadGrams).toBe(62500);
    expect(screen.getByLabelText('Carga do Trabalho 1')).toHaveDisplayValue('62,5');
    expect(screen.getByLabelText('Carga do Trabalho 1')).not.toHaveStyle({
      borderColor: colors.danger,
    });
  });

  it('accepts load with a dot and shows an existing forecast with a comma', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, {
      variations: [
        { exercises: [exerciseDraft(db, 'Voador', [{ ...workSet, loadGrams: 62500 }])] },
      ],
    });
    await renderPlannedSets(db, '0', { routineId: id });

    expect(screen.getByLabelText('Carga do Trabalho 1')).toHaveDisplayValue('62,5');

    await fireEvent.changeText(screen.getByLabelText('Carga do Trabalho 1'), '40.5');

    expect(setsOf(0)[0]?.loadGrams).toBe(40500);
  });

  it('leaves the forecast empty when the field is cleared', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');
    expect(setsOf(0)[1]?.loadGrams).toBe(80000);

    await fireEvent.changeText(screen.getByLabelText('Carga do Trabalho 1'), '');

    expect(setsOf(0)[1]?.loadGrams).toBeNull();
    expect(screen.getByLabelText('Carga do Trabalho 1')).toHaveDisplayValue('');
    expect(screen.getByLabelText('Carga do Trabalho 1')).not.toHaveStyle({
      borderColor: colors.danger,
    });
  });

  it('keeps the draft and shows the error state while the load text is not valid', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');
    const field = () => screen.getByLabelText('Carga do Trabalho 1');

    await fireEvent.changeText(field(), '62,55');

    expect(setsOf(0)[1]?.loadGrams).toBe(80000);
    expect(field()).toHaveDisplayValue('62,55');
    expect(field()).toHaveStyle({ borderColor: colors.danger });

    await fireEvent.changeText(field(), '62,5');

    expect(setsOf(0)[1]?.loadGrams).toBe(62500);
    expect(field()).not.toHaveStyle({ borderColor: colors.danger });
  });

  it('keeps what was typed in the other rows when a set is removed', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');

    await fireEvent.changeText(screen.getByLabelText('Carga do Trabalho 1'), '55');
    await fireEvent.changeText(screen.getByLabelText('Carga do Trabalho 2'), '62,5');
    await fireEvent.press(screen.getByRole('button', { name: 'Remover Aquecimento 1' }));

    expect(setsOf(0).map((set) => set.loadGrams)).toEqual([55000, 62500]);
    expect(screen.getByLabelText('Carga do Trabalho 1')).toHaveDisplayValue('55');
    expect(screen.getByLabelText('Carga do Trabalho 2')).toHaveDisplayValue('62,5');
  });

  describe('with sets that share a load', () => {
    async function renderEqualLoads() {
      const db = seededDb();
      const sets = [warmupSet, workSet, workSet];
      const id = saveTestRoutine(db, {
        variations: [{ exercises: [exerciseDraft(db, 'Voador', sets)] }],
      });
      await renderPlannedSets(db, '0', { routineId: id });
    }

    const field = (label: string) => screen.getByLabelText(`Carga do ${label}`);

    it('does not move an invalid text to another set when a set is removed', async () => {
      await renderEqualLoads();
      await fireEvent.changeText(field('Trabalho 1'), '62,55');
      expect(field('Trabalho 1')).toHaveStyle({ borderColor: colors.danger });

      await fireEvent.press(screen.getByRole('button', { name: 'Remover Aquecimento 1' }));

      expect(setsOf(0).map((set) => set.loadGrams)).toEqual([80000, 80000]);
      for (const label of ['Trabalho 1', 'Trabalho 2']) {
        expect(field(label)).toHaveDisplayValue('80');
        expect(field(label)).not.toHaveStyle({ borderColor: colors.danger });
      }
    });

    it('does not move an invalid text to another set when a warm-up is added', async () => {
      await renderEqualLoads();
      await fireEvent.changeText(field('Trabalho 1'), '62,55');

      await fireEvent.press(screen.getByRole('button', { name: 'Aquecimento' }));

      // A new warm-up has no forecast yet.
      expect(setsOf(0).map((set) => set.loadGrams)).toEqual([20000, null, 80000, 80000]);
      expect(field('Aquecimento 1')).toHaveDisplayValue('20');
      expect(field('Aquecimento 2')).toHaveDisplayValue('');
      expect(field('Trabalho 1')).toHaveDisplayValue('80');
      expect(field('Trabalho 2')).toHaveDisplayValue('80');
      for (const label of ['Aquecimento 1', 'Aquecimento 2', 'Trabalho 1', 'Trabalho 2']) {
        expect(field(label)).not.toHaveStyle({ borderColor: colors.danger });
      }
    });

    it('does not move a valid text typed another way to another set', async () => {
      await renderEqualLoads();
      await fireEvent.changeText(field('Trabalho 1'), '80,0');
      expect(field('Trabalho 1')).toHaveDisplayValue('80,0');

      await fireEvent.press(screen.getByRole('button', { name: 'Trabalho' }));

      expect(field('Trabalho 1')).toHaveDisplayValue('80');
      expect(field('Trabalho 2')).toHaveDisplayValue('80');
      expect(field('Trabalho 3')).toHaveDisplayValue('');
    });
  });

  it('stores whole repetitions, digits only, and null for an empty field', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');
    const field = () => screen.getByLabelText('Repetições do Trabalho 1');
    expect(setsOf(0)[1]?.reps).toBe(10);

    await fireEvent.changeText(field(), '8');
    expect(setsOf(0)[1]?.reps).toBe(8);

    await fireEvent.changeText(field(), '1a2,5');
    expect(setsOf(0)[1]?.reps).toBe(125);
    expect(field()).toHaveDisplayValue('125');

    await fireEvent.changeText(field(), '');
    expect(setsOf(0)[1]?.reps).toBeNull();
    expect(field()).toHaveDisplayValue('');
  });

  it('adds a warm-up after the last warm-up and a work set at the end', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');

    await fireEvent.press(screen.getByRole('button', { name: 'Aquecimento' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Trabalho' }));

    expect(setsOf(0).map((set) => set.kind)).toEqual(['warmup', 'warmup', 'work', 'work', 'work']);
    expect(screen.getByText('Aquecimento 2')).toBeOnTheScreen();
    expect(screen.getByText('Trabalho 3')).toBeOnTheScreen();
  });

  it('removes a set with its X', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');

    await fireEvent.press(screen.getByRole('button', { name: 'Remover Trabalho 2' }));

    expect(setsOf(0).map((set) => set.kind)).toEqual(['warmup', 'work']);
    expect(screen.queryByText('Trabalho 2')).not.toBeOnTheScreen();
  });

  it('shows the exercise with its group, the routine and variation in the top bar', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '1');

    expect(screen.getByText('Ficha A, variação A1')).toBeOnTheScreen();
    expect(screen.getByText('Remada curvada com barra')).toBeOnTheScreen();
    expect(screen.getByText('Costas')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Carga e repetições previstas são opcionais: servem de ponto de partida no primeiro treino.',
      ),
    ).toBeOnTheScreen();
  });

  it('titles the planned sets with the name: "Ficha A, Foco peito"', async () => {
    const db = seededDb();
    const base = routineDraft(db);
    const [a1, a2] = base.variations;
    if (!a1 || !a2) throw new Error('fixture without variations');
    const id = saveTestRoutine(db, { variations: [{ ...a1, name: 'Foco peito' }, a2] });
    await renderPlannedSets(db, '0', { routineId: id });

    expect(screen.getByText('Ficha A, Foco peito')).toBeOnTheScreen();
    expect(screen.queryByText(/variação/)).not.toBeOnTheScreen();
  });

  it('keeps "variação" for an unnamed variation of a routine that has named ones', async () => {
    const db = seededDb();
    const base = routineDraft(db);
    const [a1, a2] = base.variations;
    if (!a1 || !a2) throw new Error('fixture without variations');
    const id = saveTestRoutine(db, { variations: [{ ...a1, name: 'Foco peito' }, a2] });
    await renderPlannedSets(db, '0', { routineId: id });

    await act(async () => editor.selectVariation(1));

    expect(screen.getByText('Ficha A, variação A2')).toBeOnTheScreen();
  });

  it('follows the name typed in the editor', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');
    expect(screen.getByText('Ficha A, variação A1')).toBeOnTheScreen();

    await act(async () => editor.setVariationName(0, 'Foco peito'));

    expect(screen.getByText('Ficha A, Foco peito')).toBeOnTheScreen();
  });

  it('titles the planned sets with the routine name and the name given to its only variation', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, {
      name: 'Ficha C',
      variations: [{ name: 'Tudo', exercises: [exerciseDraft(db, 'Voador')] }],
    });
    await renderPlannedSets(db, '0', { routineId: id });

    expect(screen.getByText('Ficha C, Tudo')).toBeOnTheScreen();
  });

  it('titles the planned sets with the routine name alone when its only variation has no name', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, {
      name: 'Ficha C',
      variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
    });
    await renderPlannedSets(db, '0', { routineId: id });

    expect(screen.getByText('Ficha C')).toBeOnTheScreen();
    expect(screen.queryByText(/variação/)).not.toBeOnTheScreen();
  });

  it('keeps "Tirar da ficha" away from "Pronto"', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');

    const texts = textsInOrder();
    const remove = texts.indexOf('Tirar da ficha');
    expect(remove).toBeGreaterThan(-1);
    expect(texts.indexOf('Trocar exercício')).toBeGreaterThan(-1);
    expect(remove).toBeLessThan(texts.indexOf('Aquecimento 1'));
    expect(remove).toBeLessThan(texts.indexOf('Trabalho 2'));
    expect(texts[texts.length - 1]).toBe('Pronto');
    expect(texts.filter((text) => text === 'Tirar da ficha')).toHaveLength(1);
  });

  it('opens the picker for one exercise, leaving out the ones already in the variation', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '1');

    await fireEvent.press(screen.getByRole('button', { name: 'Trocar exercício' }));

    const call = mockPush.mock.calls[0]?.[0] as {
      pathname: string;
      params: { mode: string; exclude: string };
    };
    expect(call.pathname).toBe('/pick-exercise');
    expect(call.params.mode).toBe('single');
    const excluded = call.params.exclude.split(',');
    expect(excluded).toHaveLength(4);
    expect(excluded).toEqual(exercisesOfDraft().map((exercise) => exercise.exerciseId));
  });

  it('replaces the exercise with the picked one and keeps its sets', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '1');
    const sets = setsOf(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar exercício' }));

    await act(async () => deliverPickedIds([exerciseId(db, 'Voador')]));

    expect(exercisesOfDraft()[1]?.exerciseName).toBe('Voador');
    expect(setsOf(1)).toEqual(sets);
    expect(screen.getByText('Voador')).toBeOnTheScreen();
    expect(screen.queryByText('Remada curvada com barra')).not.toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('reports an exercise that cannot be found when replacing', async () => {
    const db = seededDb();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await renderPlannedSets(db, '1');
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar exercício' }));

    await act(async () => deliverPickedIds(['no-such-exercise']));

    expect(exercisesOfDraft()[1]?.exerciseName).toBe('Remada curvada com barra');
    expect(screen.getByText('Aconteceu um erro')).toBeOnTheScreen();
  });

  it('takes the exercise off the draft and goes back once, without asking', async () => {
    const db = seededDb();
    const id = await renderPlannedSets(db, '1');

    await fireEvent.press(screen.getByRole('button', { name: 'Tirar da ficha' }));

    expect(exercisesOfDraft().map((exercise) => exercise.exerciseName)).not.toContain(
      'Remada curvada com barra',
    );
    expect(exercisesOfDraft()).toHaveLength(3);
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
    // The draft is not saved: the database still has the exercise.
    expect(getRoutineDraft(db, id)?.draft.variations[0]?.exercises).toHaveLength(4);
  });

  it('goes back once when the last exercise is taken off', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, {
      variations: [{ exercises: [exerciseDraft(db, 'Voador', [warmupSet, workSet])] }],
    });
    await renderPlannedSets(db, '0', { routineId: id });

    await fireEvent.press(screen.getByRole('button', { name: 'Tirar da ficha' }));

    expect(exercisesOfDraft()).toHaveLength(0);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('goes back with "Pronto" and with the back button, without a dialog', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');
    await fireEvent.changeText(screen.getByLabelText('Carga do Trabalho 1'), '70');

    await fireEvent.press(screen.getByRole('button', { name: 'Pronto' }));
    expect(mockBack).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    expect(mockBack).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
    expect(editor.dirty).toBe(true);
  });

  describe('an exercise measured by time', () => {
    const planked: SetDraft[] = [
      { kind: 'warmup', loadGrams: null, reps: null, seconds: 30 },
      { kind: 'work', loadGrams: 10000, reps: null, seconds: 45 },
    ];

    async function renderTimed(sets: SetDraft[] = planked) {
      const db = seededDb();
      const id = saveTestRoutine(db, {
        variations: [{ exercises: [timedExerciseDraft(db, sets)] }],
      });
      await renderPlannedSets(db, '0', { routineId: id });
      return { db, id };
    }

    it('plans seconds instead of repetitions for a timed exercise, with its own hint and column', async () => {
      await renderTimed();

      expect(
        screen.getByText(
          'Carga e tempo previstos são opcionais: servem de ponto de partida no primeiro treino.',
        ),
      ).toBeOnTheScreen();
      expect(screen.getByText('Tempo')).toBeOnTheScreen();
      expect(screen.queryByText('Repetições')).not.toBeOnTheScreen();
      expect(screen.queryByLabelText('Repetições do Trabalho 1')).not.toBeOnTheScreen();
      const field = screen.getByLabelText('Tempo do Trabalho 1');
      expect(field).toHaveDisplayValue('45');
      expect(field).toHaveProp('maxLength', 4);
      expect(screen.getByLabelText('Tempo do Aquecimento 1')).toHaveDisplayValue('30');
      expect(screen.getAllByText('s')).toHaveLength(2);
    });

    it('stores whole seconds, digits only, and null for an empty field', async () => {
      await renderTimed();
      const field = () => screen.getByLabelText('Tempo do Trabalho 1');

      await fireEvent.changeText(field(), '9x0');
      expect(setsOf(0)[1]?.seconds).toBe(90);
      expect(field()).toHaveDisplayValue('90');

      await fireEvent.changeText(field(), '');
      expect(setsOf(0)[1]?.seconds).toBeNull();
      expect(field()).toHaveDisplayValue('');
    });

    it('shows no time and keeps the old repetitions for an exercise that was measured by repetitions', async () => {
      const db = seededDb();
      const planned: SetDraft[] = [{ kind: 'work', loadGrams: 5000, reps: 12 }];
      const id = saveTestRoutine(db, {
        variations: [{ exercises: [exerciseDraft(db, 'Abdominal infra', planned)] }],
      });
      // The exercise is registered as timed afterwards: the routine still holds the 12 repetitions.
      timedExerciseDraft(db, []);
      await renderPlannedSets(db, '0', { routineId: id });
      expect(setsOf(0)[0]).toMatchObject({ reps: 12 });
      const field = () => screen.getByLabelText('Tempo do Trabalho 1');
      expect(field()).toHaveDisplayValue('');

      await fireEvent.changeText(field(), '50');

      // Only the time is edited: the repetitions of the other measure are not wiped from the draft.
      expect(setsOf(0)[0]).toEqual({ kind: 'work', loadGrams: 5000, reps: 12, seconds: 50 });
    });

    it('keeps the load of a timed set, zero meaning body weight', async () => {
      await renderTimed();
      const load = () => screen.getByLabelText('Carga do Trabalho 1');
      expect(load()).toHaveDisplayValue('10');

      await fireEvent.changeText(load(), '0');
      expect(setsOf(0)[1]?.loadGrams).toBe(0);
      expect(load()).toHaveDisplayValue('0');
      expect(load()).not.toHaveStyle({ borderColor: colors.danger });

      await fireEvent.changeText(load(), '12,5');
      expect(setsOf(0)[1]?.loadGrams).toBe(12500);
      expect(setsOf(0)[1]?.seconds).toBe(45);
    });

    it('saves the planned seconds with the routine', async () => {
      const { db, id } = await renderTimed();

      await fireEvent.changeText(screen.getByLabelText('Tempo do Trabalho 1'), '75');
      await fireEvent.changeText(screen.getByLabelText('Tempo do Aquecimento 1'), '');
      await act(async () => {
        editor.save();
      });

      const saved = getRoutineDraft(db, id)?.draft.variations[0]?.exercises[0];
      expect(saved?.measure).toBe('time');
      expect(saved?.sets.map((set) => [set.seconds, set.reps])).toEqual([
        [null, null],
        [75, null],
      ]);
    });

    it('shows repetitions for an exercise measured by repetitions, even with seconds left over', async () => {
      const db = seededDb();
      const id = saveTestRoutine(db, {
        variations: [
          {
            exercises: [
              exerciseDraft(db, 'Voador', [{ kind: 'work', loadGrams: 0, reps: 8, seconds: 45 }]),
            ],
          },
        ],
      });
      await renderPlannedSets(db, '0', { routineId: id });

      expect(screen.getByLabelText('Repetições do Trabalho 1')).toHaveDisplayValue('8');
      expect(screen.queryByLabelText('Tempo do Trabalho 1')).not.toBeOnTheScreen();
      expect(screen.getByText('Repetições')).toBeOnTheScreen();
      expect(screen.queryByText('Tempo')).not.toBeOnTheScreen();
    });

    it('switches to the time fields when the exercise is replaced by a timed one', async () => {
      const db = seededDb();
      timedExerciseDraft(db, []);
      await renderPlannedSets(db, '1');
      expect(screen.getByLabelText('Repetições do Trabalho 1')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Trocar exercício' }));

      await act(async () => deliverPickedIds([exerciseId(db, 'Abdominal infra')]));

      expect(exercisesOfDraft()[1]?.measure).toBe('time');
      expect(screen.getByLabelText('Tempo do Trabalho 1')).toHaveDisplayValue('');
      expect(screen.queryByLabelText('Repetições do Trabalho 1')).not.toBeOnTheScreen();
      expect(screen.getByText('Tempo')).toBeOnTheScreen();
    });
  });

  it.each(['7', '-1', 'abc', '1.5'])(
    'goes back instead of rendering when the item %s is not an exercise',
    async (itemId) => {
      const db = seededDb();
      await renderPlannedSets(db, itemId);

      expect(mockBack).toHaveBeenCalledTimes(1);
      expect(screen.queryByText('Pronto')).not.toBeOnTheScreen();
    },
  );
});
