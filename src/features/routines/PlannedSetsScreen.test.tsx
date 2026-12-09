import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { eq, sql } from 'drizzle-orm';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';

import { listExercises, saveExercise, setExerciseLoadType } from '@/db/repositories/exercises';
import { getMachineSettings, saveMachineSettings } from '@/db/repositories/machineSettings';
import { getRoutineDraft } from '@/db/repositories/routines';
import { exercises } from '@/db/schema';
import type { Db } from '@/db/types';
import type { RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';
import { colors } from '@/theme/tokens';
import { measureLines } from '@/testing/cutText';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { expectWarning } from '@/testing/toastAssertions';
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

    // Mockup 139, option 1: the marker says the short word, so the two fields have room.
    expect(screen.getByText('Aquec. 1')).toBeOnTheScreen();
    expect(screen.getByText('Trab. 1')).toBeOnTheScreen();
    expect(screen.getByText('Trab. 2')).toBeOnTheScreen();
    expect(screen.queryByText('Aquec. 2')).not.toBeOnTheScreen();
    expect(screen.queryByText('Trab. 3')).not.toBeOnTheScreen();
    expect(screen.queryByText('Aquecimento 1')).not.toBeOnTheScreen();
    // A screen reader still hears the whole word.
    expect(screen.getByLabelText('Carga do Aquecimento 1')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Remover Trabalho 2' })).toBeOnTheScreen();
  });

  it('keeps the marker to 76 dp and gives the column titles a row of 48 dp (mockup 139, option 1; point F)', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');

    // 320 dp of panel - 2 of border - 16 inside - 76 marker - 44 "✕" - 3 gaps of 8 = 2 fields of 79.
    expect(screen.getAllByTestId('planned-set-marker')[0]).toHaveStyle({ width: 76 });
    expect(screen.getByTestId('planned-sets-columns')).toHaveStyle({ minHeight: 48 });
    // The selectors stay inside their columns: no negative margin reaching into the gaps.
    const selector = screen.getByRole('button', { name: 'Tipo de carga: peso total' });
    expect(selector.parent).not.toHaveStyle({ marginHorizontal: -4 });
    expect(selector).toHaveStyle({ paddingVertical: 5, paddingLeft: 8 });
  });

  it('titles the load column "Cada lado" for a per-side exercise, and names its fields so', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, {
      variations: [{ exercises: [exerciseDraft(db, 'Voador'), exerciseDraft(db, 'Barra fixa')] }],
    });
    setExerciseLoadType(db, exerciseId(db, 'Voador'), 'per_side');

    await renderPlannedSets(db, '0', { routineId: id });

    expect(screen.getByText('Cada lado')).toBeOnTheScreen();
    expect(screen.queryByText('Peso total')).not.toBeOnTheScreen();
    expect(screen.queryByText('Carga')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Carga de cada lado do Trabalho 1')).toBeOnTheScreen();
    expect(screen.getByLabelText('Carga de cada lado do Aquecimento 1')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Carga do Trabalho 1')).not.toBeOnTheScreen();
  });

  it('titles the load column "Peso total" for an exercise with the total weight, keeping "Carga do ..." for its fields', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');

    expect(screen.getByText('Peso total')).toBeOnTheScreen();
    expect(screen.queryByText('Cada lado')).not.toBeOnTheScreen();
    expect(screen.queryByText('Carga')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Carga do Trabalho 1')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Carga de cada lado do Trabalho 1')).not.toBeOnTheScreen();
  });

  describe('the load type, chosen in the title of the load column', () => {
    const SUBTITLE = 'Como você anota o peso deste exercício.';

    /** "Voador" (per side) and "Barra fixa" (total), the same two in both variations. */
    function twoVariationsDb() {
      const db = seededDb();
      const id = saveTestRoutine(db, {
        variations: [
          { exercises: [exerciseDraft(db, 'Voador'), exerciseDraft(db, 'Barra fixa')] },
          { exercises: [exerciseDraft(db, 'Barra fixa'), exerciseDraft(db, 'Voador')] },
        ],
      });
      return { db, id };
    }

    function storedLoadType(db: Db, name: string) {
      return listExercises(db).find((item) => item.name === name)?.loadType;
    }

    it('is a button that a screen reader names "Tipo de carga: peso total" or "... cada lado"', async () => {
      const { db, id } = twoVariationsDb();
      setExerciseLoadType(db, exerciseId(db, 'Voador'), 'per_side');

      await renderPlannedSets(db, '0', { routineId: id });
      expect(screen.getByRole('button', { name: 'Tipo de carga: cada lado' })).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Tipo de carga: peso total' })).toBeNull();
    });

    it('says "Tipo de carga: peso total" for a total exercise, with no note beside it', async () => {
      const db = seededDb();
      await renderPlannedSets(db, '0');

      expect(screen.getByRole('button', { name: 'Tipo de carga: peso total' })).toBeOnTheScreen();
      expect(screen.queryByText('o trabalho conta os dois lados')).not.toBeOnTheScreen();
    });

    it('leaves "Tipo" as plain text and makes both load type and measure column titles buttons', async () => {
      const db = seededDb();
      await renderPlannedSets(db, '0');

      expect(screen.getByText('Tipo')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: /^Tipo$/ })).toBeNull();
      expect(screen.getByRole('button', { name: 'Tipo de carga: peso total' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Medida: repetições' })).toBeOnTheScreen();
    });

    it('switches the exercise measure between Repetições and Tempo from the column title without marking the routine dirty', async () => {
      const db = seededDb();
      const id = await renderPlannedSets(db, '0');
      const name = exercisesOfDraft()[0]?.exerciseName ?? '';
      const before = getRoutineDraft(db, id)?.version;

      await fireEvent.press(screen.getByRole('button', { name: 'Medida: repetições' }));
      expect(screen.getByText('Como se mede')).toBeOnTheScreen();
      expect(screen.getByRole('radio', { name: 'Repetições' })).toBeChecked();
      await fireEvent.press(screen.getByRole('radio', { name: 'Tempo' }));

      expect(listExercises(db).find((item) => item.name === name)?.measure).toBe('time');
      expect(screen.getByRole('button', { name: 'Medida: tempo' })).toBeOnTheScreen();
      expect(screen.getByLabelText('Tempo do Trabalho 1')).toBeOnTheScreen();
      expect(editor.dirty).toBe(false);
      expect(getRoutineDraft(db, id)?.version).toBe(before);
    });

    it('opens the sheet "Tipo de carga" with both choices and the current one checked', async () => {
      const db = seededDb();
      await renderPlannedSets(db, '0');

      await fireEvent.press(screen.getByRole('button', { name: 'Tipo de carga: peso total' }));

      expect(screen.getByText('Tipo de carga')).toBeOnTheScreen();
      expect(screen.getByText(SUBTITLE)).toBeOnTheScreen();
      expect(screen.getByText('o número é a soma: conta uma vez')).toBeOnTheScreen();
      expect(screen.getByText('o número é o peso de um lado: conta em dobro')).toBeOnTheScreen();
      expect(screen.getByRole('radio', { name: 'Peso total' })).toBeChecked();
      expect(screen.getByRole('radio', { name: 'Cada lado' })).not.toBeChecked();
    });

    it('closes the sheet with "Cancelar" and changes nothing', async () => {
      const db = seededDb();
      await renderPlannedSets(db, '0');
      await fireEvent.press(screen.getByRole('button', { name: 'Tipo de carga: peso total' }));

      await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

      expect(screen.queryByText(SUBTITLE)).not.toBeOnTheScreen();
      expect(storedLoadType(db, exercisesOfDraft()[0]?.exerciseName ?? '')).toBe('total');
    });

    it('stores the type on the exercise at once, titles the column and names the fields after it, and keeps the planned numbers', async () => {
      const db = seededDb();
      await renderPlannedSets(db, '0');
      const name = exercisesOfDraft()[0]?.exerciseName ?? '';
      const sets = setsOf(0);

      await fireEvent.press(screen.getByRole('button', { name: 'Tipo de carga: peso total' }));
      await fireEvent.press(screen.getByRole('radio', { name: 'Cada lado' }));

      expect(storedLoadType(db, name)).toBe('per_side');
      expect(screen.queryByText(SUBTITLE)).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Tipo de carga: cada lado' })).toBeOnTheScreen();
      expect(screen.getByText('Cada lado')).toBeOnTheScreen();
      expect(screen.getByLabelText('Carga de cada lado do Trabalho 1')).toBeOnTheScreen();
      expect(setsOf(0)).toEqual(sets);
      expect(screen.getByLabelText('Carga de cada lado do Trabalho 1')).toHaveDisplayValue('80');
    });

    it('does not mark the routine as changed and creates no version of it', async () => {
      const db = seededDb();
      const id = await renderPlannedSets(db, '0');
      const before = getRoutineDraft(db, id)?.version;
      expect(editor.dirty).toBe(false);

      await fireEvent.press(screen.getByRole('button', { name: 'Tipo de carga: peso total' }));
      await fireEvent.press(screen.getByRole('radio', { name: 'Cada lado' }));

      expect(editor.dirty).toBe(false);
      expect(getRoutineDraft(db, id)?.version).toBe(before);
    });

    it('gives the new type to the exercise in every variation of the draft, and to no other exercise', async () => {
      const { db, id } = twoVariationsDb();
      await renderPlannedSets(db, '1', { routineId: id });
      // The first variation is the selected one, and its second exercise is "Barra fixa".
      expect(exercisesOfDraft()[1]?.exerciseName).toBe('Barra fixa');

      await fireEvent.press(screen.getByRole('button', { name: 'Tipo de carga: peso total' }));
      await fireEvent.press(screen.getByRole('radio', { name: 'Cada lado' }));

      const loadTypes = editor.draft.variations.map((variation) =>
        variation.exercises.map((item) => [item.exerciseName, item.loadType]),
      );
      expect(loadTypes).toEqual([
        [
          ['Voador', 'total'],
          ['Barra fixa', 'per_side'],
        ],
        [
          ['Barra fixa', 'per_side'],
          ['Voador', 'total'],
        ],
      ]);
      expect(storedLoadType(db, 'Barra fixa')).toBe('per_side');
      expect(storedLoadType(db, 'Voador')).toBe('total');
    });

    it('changes nothing when the type already in use is chosen again', async () => {
      const db = seededDb();
      await renderPlannedSets(db, '0');
      const draftBefore = editor.draft;
      const name = exercisesOfDraft()[0]?.exerciseName ?? '';

      await fireEvent.press(screen.getByRole('button', { name: 'Tipo de carga: peso total' }));
      await fireEvent.press(screen.getByRole('radio', { name: 'Peso total' }));

      expect(screen.queryByText(SUBTITLE)).not.toBeOnTheScreen();
      expect(editor.draft).toBe(draftBefore);
      expect(storedLoadType(db, name)).toBe('total');
    });

    it('goes back to "Peso total" and the column title follows', async () => {
      const { db, id } = twoVariationsDb();
      setExerciseLoadType(db, exerciseId(db, 'Voador'), 'per_side');
      await renderPlannedSets(db, '0', { routineId: id });

      await fireEvent.press(screen.getByRole('button', { name: 'Tipo de carga: cada lado' }));
      await fireEvent.press(screen.getByRole('radio', { name: 'Peso total' }));

      expect(storedLoadType(db, 'Voador')).toBe('total');
      expect(screen.getByText('Peso total')).toBeOnTheScreen();
      expect(screen.getByLabelText('Carga do Trabalho 1')).toBeOnTheScreen();
    });

    it('reports a failed write and keeps the type on the screen', async () => {
      const db = seededDb();
      jest.spyOn(console, 'error').mockImplementation(() => undefined);
      await renderPlannedSets(db, '0');
      // The exercise vanishes from the database behind the screen's back: the write refuses it.
      db.run(sql`PRAGMA foreign_keys = OFF`);
      db.delete(exercises)
        .where(eq(exercises.id, exercisesOfDraft()[0]?.exerciseId ?? ''))
        .run();

      await fireEvent.press(screen.getByRole('button', { name: 'Tipo de carga: peso total' }));
      await fireEvent.press(screen.getByRole('radio', { name: 'Cada lado' }));

      expect(screen.getByText('Aconteceu um erro')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Tipo de carga: peso total' })).toBeOnTheScreen();
      expect(exercisesOfDraft()[0]?.loadType).toBe('total');
    });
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
    expect(screen.getByText('Aquec. 2')).toBeOnTheScreen();
    expect(screen.getByText('Trab. 3')).toBeOnTheScreen();
  });

  it('removes a set with its X', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');

    await fireEvent.press(screen.getByRole('button', { name: 'Remover Trabalho 2' }));

    expect(setsOf(0).map((set) => set.kind)).toEqual(['warmup', 'work']);
    expect(screen.queryByText('Trab. 2')).not.toBeOnTheScreen();
  });

  it('shows the exercise with its group, the routine and variation in the top bar', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '1');

    // The variation is a tag beside the routine name (mockup 140, C1), never written out.
    const title = within(screen.getByTestId('planned-sets-title'));
    expect(title.getByText('Ficha A')).toBeOnTheScreen();
    expect(title.getByText('A1')).toBeOnTheScreen();
    expect(screen.queryByText(/variação/)).not.toBeOnTheScreen();
    expect(screen.getByText('Remada curvada com barra')).toBeOnTheScreen();
    expect(screen.getByText('Costas')).toBeOnTheScreen();
    // The machine settings box took the place of the line about optional loads (mockup 203 · 1).
    expect(screen.queryByText(/são opcionais/)).not.toBeOnTheScreen();
    expect(screen.queryByText('Séries previstas')).not.toBeOnTheScreen();
  });

  it('titles the planned sets with the name of the variation in the tag: "Ficha A" + "Foco peito"', async () => {
    const db = seededDb();
    const base = routineDraft(db);
    const [a1, a2] = base.variations;
    if (!a1 || !a2) throw new Error('fixture without variations');
    const id = saveTestRoutine(db, { variations: [{ ...a1, name: 'Foco peito' }, a2] });
    await renderPlannedSets(db, '0', { routineId: id });

    const title = within(screen.getByTestId('planned-sets-title'));
    expect(title.getByText('Ficha A')).toBeOnTheScreen();
    expect(title.getByText('Foco peito')).toBeOnTheScreen();
    expect(screen.queryByText(/variação/)).not.toBeOnTheScreen();
  });

  it('sends the tag to the line below when the routine name leaves no room for it', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');

    const title = screen.getByTestId('planned-sets-title');
    expect(StyleSheet.flatten(title.props.style).flexWrap).toBe('wrap');
    expect(within(title).getByText('Ficha A')).toHaveProp('numberOfLines', 1);
  });

  it('tags an unnamed variation of a routine that has named ones with its automatic label', async () => {
    const db = seededDb();
    const base = routineDraft(db);
    const [a1, a2] = base.variations;
    if (!a1 || !a2) throw new Error('fixture without variations');
    const id = saveTestRoutine(db, { variations: [{ ...a1, name: 'Foco peito' }, a2] });
    await renderPlannedSets(db, '0', { routineId: id });

    await act(async () => editor.selectVariation(1));

    expect(within(screen.getByTestId('planned-sets-title')).getByText('A2')).toBeOnTheScreen();
    expect(screen.queryByText(/variação/)).not.toBeOnTheScreen();
  });

  it('follows the name typed in the editor', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');
    const title = within(screen.getByTestId('planned-sets-title'));
    expect(title.getByText('A1')).toBeOnTheScreen();

    await act(async () => editor.setVariationName(0, 'Foco peito'));

    expect(title.getByText('Foco peito')).toBeOnTheScreen();
    expect(title.queryByText('A1')).not.toBeOnTheScreen();
  });

  it('titles the planned sets with the routine name and the name given to its only variation', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, {
      name: 'Ficha C',
      variations: [{ name: 'Tudo', exercises: [exerciseDraft(db, 'Voador')] }],
    });
    await renderPlannedSets(db, '0', { routineId: id });

    const title = within(screen.getByTestId('planned-sets-title'));
    expect(title.getByText('Ficha C')).toBeOnTheScreen();
    expect(title.getByText('Tudo')).toBeOnTheScreen();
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

  it('has neither "Trocar exercício" nor "Tirar da ficha": the planned sets are only the sets', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '1');

    expect(screen.queryByText('Trocar exercício')).not.toBeOnTheScreen();
    expect(screen.queryByText('Tirar da ficha')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Trocar exercício' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Tirar da ficha' })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeOnTheScreen();
    expect(textsInOrder().at(-1)).toBe('Trabalho');
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('goes back with the back button, without a dialog, keeping the change in the draft', async () => {
    const db = seededDb();
    const id = await renderPlannedSets(db, '0');
    const before = getRoutineDraft(db, id)?.version;
    await fireEvent.changeText(screen.getByLabelText('Carga do Trabalho 1'), '70');

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
    expect(editor.dirty).toBe(true);
    expect(getRoutineDraft(db, id)?.version).toBe(before);
  });

  describe('"Salvar" and the machine settings (mockup 203 · 1 and 5)', () => {
    const settings = [
      { name: 'Altura do banco', value: '4' },
      { name: 'Encosto', value: '2' },
      { name: 'Pegada neutra', value: 'sim' },
    ];

    it('shows the default machine settings of the exercise, tagged "padrão"', async () => {
      const db = seededDb();
      const row = exerciseId(db, 'Leg press 45°');
      saveMachineSettings(db, { exerciseId: row, placeId: null, settings });
      await renderPlannedSets(db, '0');

      expect(screen.getByText('AJUSTES DO APARELHO')).toBeOnTheScreen();
      expect(screen.getByText('padrão')).toBeOnTheScreen();
      expect(
        screen.getByRole('button', {
          name: 'Ajustes do aparelho: Altura do banco 4, Encosto 2, Pegada neutra sim',
        }),
      ).toBeOnTheScreen();
    });

    it('says "nenhum ajuste anotado" for an exercise with no default', async () => {
      const db = seededDb();
      await renderPlannedSets(db, '0');

      expect(
        screen.getByRole('button', { name: 'Ajustes do aparelho: nenhum ajuste anotado' }),
      ).toBeOnTheScreen();
      expect(screen.getByText('padrão')).toBeOnTheScreen();
    });

    it('opens the settings sheet straight on the fields from the box, and saves the default', async () => {
      const db = seededDb();
      const row = exerciseId(db, 'Leg press 45°');
      saveMachineSettings(db, { exerciseId: row, placeId: null, settings: settings.slice(0, 1) });
      await renderPlannedSets(db, '0');

      await fireEvent.press(
        screen.getByRole('button', { name: 'Ajustes do aparelho: Altura do banco 4' }),
      );
      expect(screen.getByText('Cancelar')).toBeOnTheScreen();
      await fireEvent.changeText(screen.getByLabelText('Valor de Altura do banco'), '6');
      const sheetButtons = screen.getAllByRole('button', { name: 'Salvar' });
      await fireEvent.press(sheetButtons[sheetButtons.length - 1] as never);

      expect(getMachineSettings(db, row, null).settings).toEqual([
        { name: 'Altura do banco', value: '6' },
      ]);
      expect(screen.queryByText('Cancelar')).not.toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: 'Ajustes do aparelho: Altura do banco 6' }),
      ).toBeOnTheScreen();
      expect(mockBack).not.toHaveBeenCalled();
    });

    it('saves the routine at once with "Salvar" and goes back', async () => {
      const db = seededDb();
      const id = await renderPlannedSets(db, '0');
      const before = getRoutineDraft(db, id)?.version ?? 0;
      await fireEvent.changeText(screen.getByLabelText('Carga do Trabalho 1'), '70');

      await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

      const saved = getRoutineDraft(db, id);
      expect(saved?.version).toBe(before + 1);
      expect(saved?.draft.variations[0]?.exercises[0]?.sets[1]?.loadGrams).toBe(70_000);
      expect(mockBack).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Ficha salva')).toBeOnTheScreen();
    });

    it('only goes back when nothing changed', async () => {
      const db = seededDb();
      const id = await renderPlannedSets(db, '0');
      const before = getRoutineDraft(db, id)?.version;

      await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

      expect(getRoutineDraft(db, id)?.version).toBe(before);
      expect(mockBack).toHaveBeenCalledTimes(1);
      expect(screen.queryByText('Ficha salva')).not.toBeOnTheScreen();
    });

    async function renderNewRoutine(db: Db) {
      mockParams = { id: 'new', itemId: '0' };
      await renderWithProviders(
        <RoutineEditorProvider id="new">
          <CaptureEditor />
          <PlannedSetsScreen />
        </RoutineEditorProvider>,
        { db },
      );
      await act(async () => editor.addExercises([exerciseId(db, 'Remada curvada com barra')]));
      mockBack.mockReset();
    }

    it('only goes back in a routine never saved, keeping the sets in the draft', async () => {
      const db = seededDb();
      await renderNewRoutine(db);
      const routinesBefore = db.all(sql`select id from routines`).length;
      await fireEvent.press(screen.getByRole('button', { name: 'Aquecimento' }));

      await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

      expect(mockBack).toHaveBeenCalledTimes(1);
      expect(editor.isNew).toBe(true);
      expect(db.all(sql`select id from routines`)).toHaveLength(routinesBefore);
      expect(editor.draft.variations[0]?.exercises[0]?.sets.length).toBeGreaterThan(0);
      expect(screen.queryByText('Ficha salva')).not.toBeOnTheScreen();
    });

    it('saves the machine settings at once in a routine never saved', async () => {
      const db = seededDb();
      await renderNewRoutine(db);
      const row = exerciseId(db, 'Remada curvada com barra');

      await fireEvent.press(
        screen.getByRole('button', { name: 'Ajustes do aparelho: nenhum ajuste anotado' }),
      );
      await fireEvent.changeText(screen.getByLabelText('Nome do ajuste'), 'Banco');
      await fireEvent.changeText(screen.getByLabelText('Valor de Banco'), '3');
      const sheetButtons = screen.getAllByRole('button', { name: 'Salvar' });
      await fireEvent.press(sheetButtons[sheetButtons.length - 1] as never);

      expect(getMachineSettings(db, row, null).settings).toEqual([{ name: 'Banco', value: '3' }]);
      expect(editor.isNew).toBe(true);
    });

    it('warns and stays when the routine cannot be saved', async () => {
      const db = seededDb();
      const id = await renderPlannedSets(db, '0');
      const before = getRoutineDraft(db, id)?.version;
      await act(async () => editor.setName(''));

      await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

      expectWarning('Informe o nome da ficha.');
      expect(mockBack).not.toHaveBeenCalled();
      expect(getRoutineDraft(db, id)?.version).toBe(before);
    });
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

    it('plans seconds instead of repetitions for a timed exercise, with its own column', async () => {
      await renderTimed();

      expect(screen.getByText('Tempo')).toBeOnTheScreen();
      expect(screen.queryByText('Repetições')).not.toBeOnTheScreen();
      expect(screen.queryByLabelText('Repetições do Trabalho 1')).not.toBeOnTheScreen();
      const field = screen.getByLabelText('Tempo do Trabalho 1');
      expect(field).toHaveDisplayValue('0:45');
      expect(screen.getByLabelText('Tempo do Aquecimento 1')).toHaveDisplayValue('0:30');
      expect(screen.getAllByText('min')).toHaveLength(2);
      expect(screen.queryByText('s')).not.toBeOnTheScreen();
    });

    it('shows a planned time of a minute or more as a clock, minutes past 59 included', async () => {
      await renderTimed([
        { kind: 'warmup', loadGrams: null, reps: null, seconds: 62 },
        { kind: 'work', loadGrams: 10000, reps: null, seconds: 5999 },
      ]);

      expect(screen.getByLabelText('Tempo do Aquecimento 1')).toHaveDisplayValue('1:02');
      expect(screen.getByLabelText('Tempo do Trabalho 1')).toHaveDisplayValue('99:59');
    });

    it('lets the field hold the digits of the clock, four at most, while it is edited', async () => {
      await renderTimed();
      const field = screen.getByLabelText('Tempo do Trabalho 1');

      await fireEvent(field, 'focus');

      expect(field).toHaveDisplayValue('45');
      expect(field).toHaveProp('maxLength', 4);
    });

    it('keeps the cursor at the end of the digits while the time is edited, so typing goes on from the right', async () => {
      await renderTimed();
      const field = () => screen.getByLabelText('Tempo do Trabalho 1');
      expect(field().props.selection).toBeUndefined();

      // The tap has put the cursor anywhere in "0:45"; the swap to the digits sends it to the end.
      await fireEvent(field(), 'focus');
      expect(field()).toHaveProp('selection', { start: 2, end: 2 });

      await fireEvent.changeText(field(), '451');
      expect(field()).toHaveProp('selection', { start: 3, end: 3 });
      await fireEvent.changeText(field(), '4');
      expect(field()).toHaveProp('selection', { start: 1, end: 1 });

      await fireEvent(field(), 'blur');
      expect(field().props.selection).toBeUndefined();
    });

    it('does not let a larger font scale grow the planned time past its field', async () => {
      await renderTimed();

      expect(screen.getByLabelText('Tempo do Trabalho 1')).toHaveProp('maxFontSizeMultiplier', 1);
      expect(screen.getAllByText('min')[0]).toHaveProp('maxFontSizeMultiplier', 1);
      expect(
        screen.getByLabelText('Carga do Trabalho 1').props.maxFontSizeMultiplier,
      ).toBeUndefined();
    });

    it('reads the digits typed as a clock filled from the right', async () => {
      await renderTimed();
      const field = () => screen.getByLabelText('Tempo do Trabalho 1');
      await fireEvent(field(), 'focus');

      await fireEvent.changeText(field(), '1');
      expect(setsOf(0)[1]?.seconds).toBe(1);
      await fireEvent.changeText(field(), '102');
      expect(setsOf(0)[1]?.seconds).toBe(62);
      expect(field()).toHaveDisplayValue('102');
      await fireEvent.changeText(field(), '1230');
      expect(setsOf(0)[1]?.seconds).toBe(750);
    });

    it('writes the clock when the field is left, "190" becoming 2:30', async () => {
      await renderTimed();
      const field = () => screen.getByLabelText('Tempo do Trabalho 1');
      await fireEvent(field(), 'focus');

      await fireEvent.changeText(field(), '190');
      expect(field()).toHaveDisplayValue('190');
      await fireEvent(field(), 'blur');

      expect(setsOf(0)[1]?.seconds).toBe(150);
      expect(field()).toHaveDisplayValue('2:30');
      expect(field()).toHaveProp('maxLength', 5);
    });

    it('caps a typed time at 99:59', async () => {
      await renderTimed();
      const field = () => screen.getByLabelText('Tempo do Trabalho 1');
      await fireEvent(field(), 'focus');

      await fireEvent.changeText(field(), '9999');
      await fireEvent(field(), 'blur');

      expect(setsOf(0)[1]?.seconds).toBe(5999);
      expect(field()).toHaveDisplayValue('99:59');
    });

    it('starts from what the field held when it is touched again', async () => {
      await renderTimed([
        { kind: 'warmup', loadGrams: null, reps: null, seconds: 30 },
        { kind: 'work', loadGrams: 10000, reps: null, seconds: 62 },
      ]);
      const field = () => screen.getByLabelText('Tempo do Trabalho 1');

      await fireEvent(field(), 'focus');

      expect(field()).toHaveDisplayValue('102');
    });

    it('stores whole seconds, digits only, and null for an empty or zero field', async () => {
      await renderTimed();
      const field = () => screen.getByLabelText('Tempo do Trabalho 1');
      await fireEvent(field(), 'focus');

      await fireEvent.changeText(field(), '9x0');
      expect(setsOf(0)[1]?.seconds).toBe(90);
      expect(field()).toHaveDisplayValue('90');

      await fireEvent.changeText(field(), '');
      expect(setsOf(0)[1]?.seconds).toBeNull();
      expect(field()).toHaveDisplayValue('');

      await fireEvent.changeText(field(), '00');
      expect(setsOf(0)[1]?.seconds).toBeNull();
      await fireEvent(field(), 'blur');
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

      await fireEvent(field(), 'focus');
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

      await fireEvent.changeText(screen.getByLabelText('Tempo do Trabalho 1'), '115');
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
  });

  it.each(['7', '-1', 'abc', '1.5'])(
    'goes back instead of rendering when the item %s is not an exercise',
    async (itemId) => {
      const db = seededDb();
      await renderPlannedSets(db, itemId);

      expect(mockBack).toHaveBeenCalledTimes(1);
      expect(screen.queryByText('Salvar')).not.toBeOnTheScreen();
    },
  );

  it('keeps the exercise title to two lines with its group tag (mockup 220)', async () => {
    const db = seededDb();
    await renderPlannedSets(db, '0');
    expect(
      within(screen.getByTestId('planned-sets-exercise')).getByTestId('tag'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('planned-sets-exercise-name')).toHaveProp('numberOfLines', 2);
  });

  it('opens the whole name when the cut title is tapped (mockup 223)', async () => {
    await renderPlannedSets(seededDb(), '0');
    await measureLines('planned-sets-exercise-measure', 3);
    await fireEvent.press(screen.getByTestId('planned-sets-exercise-name'));
    expect(screen.getByText('EXERCÍCIO')).toBeOnTheScreen();
  });

  it('does nothing when the title is not cut (mockup 223)', async () => {
    await renderPlannedSets(seededDb(), '0');
    await measureLines('planned-sets-exercise-measure', 1);
    await fireEvent.press(screen.getByTestId('planned-sets-exercise-name'));
    expect(screen.queryByText('EXERCÍCIO')).not.toBeOnTheScreen();
  });

  it('opens the whole routine name on a tap of the cut title (mockup 223)', async () => {
    await renderPlannedSets(seededDb(), '0');
    await measureLines('planned-sets-title-measure', 2);
    await fireEvent.press(within(screen.getByTestId('planned-sets-title')).getByText(/Ficha/));
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
  });

  it('does nothing on a tap of the whole routine name (mockup 223)', async () => {
    await renderPlannedSets(seededDb(), '0');
    await measureLines('planned-sets-title-measure', 1);
    await fireEvent.press(within(screen.getByTestId('planned-sets-title')).getByText(/Ficha/));
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });
});
