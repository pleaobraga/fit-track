import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { BackHandler, StyleSheet } from 'react-native';

import { getWorkoutAnalysis } from '@/db/repositories/analysisQueries';
import { setExerciseLoadType } from '@/db/repositories/exercises';
import * as machineSettingsRepository from '@/db/repositories/machineSettings';
import { getMachineSettings, saveMachineSettings } from '@/db/repositories/machineSettings';
import { createPlace, setWorkoutPlace } from '@/db/repositories/places';
import { getRoutineDraft } from '@/db/repositories/routines';
import { finishWorkout } from '@/db/repositories/workoutLifecycle';
import { applyWorkoutEdits, completeSet, getWorkout } from '@/db/repositories/workouts';
import * as workouts from '@/db/repositories/workouts';
import { exercises } from '@/db/schema';
import type { Db } from '@/db/types';
import type { SetDraft } from '@/domain/routines/types';
import { listErrors } from '@/errors/errorLog';
import { deliverPickedIds } from '@/features/exercises/pickerResult';
import { answerMeasureInWindow, deferMeasureInWindow } from '@/testing/measureInWindow';
import { layoutEvent, scrollToEndOf } from '@/testing/scrollViewProbe';
import { renderWithProviders } from '@/testing/renderWithProviders';
import {
  exerciseDraft,
  exerciseId,
  saveTestRoutine,
  seededDb,
  warmupSet,
  workSet,
} from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';
import { colors, radius } from '@/theme/tokens';

import LogSetScreen from './LogSetScreen';
import { ACTION_CHANGE_GUARD_MS, footClock } from './LogSetFoot';
import { notifyWorkoutsChanged } from './useWorkout';
import { cooldownClock, resetWriteCooldownForTests, WRITE_COOLDOWN_MS } from './writeCooldown';
import { measureLines } from '@/testing/cutText';

const mockBack = jest.fn();
const mockDismissAll = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();
let mockParams: { id?: string; position?: string } = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({
      back: mockBack,
      replace: mockReplace,
      push: mockPush,
      dismissAll: mockDismissAll,
    }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

// By default every write finds the cooldown over, so tests may record sets one right after the
// other; the tests of the cooldown itself take the clock in their own hands.
let clock: jest.SpyInstance<number, []>;
beforeEach(() => {
  resetWriteCooldownForTests();
  let tick = 0;
  clock = jest
    .spyOn(cooldownClock, 'now')
    .mockImplementation(() => (tick += 2 * WRITE_COOLDOWN_MS));
  mockBack.mockReset();
  mockDismissAll.mockReset();
  mockReplace.mockReset();
  mockPush.mockReset();
  mockParams = {};
});

afterEach(() => clock.mockRestore());

// The foot ignores presses for a moment after its action changes. By default the clock it reads is
// well past that at every look, so a test may press the new action at once; the tests of the guard
// itself take the clock in their own hands.
let footTime: jest.SpyInstance<number, []>;
beforeEach(() => {
  let tick = 0;
  footTime = jest
    .spyOn(footClock, 'now')
    .mockImplementation(() => (tick += 2 * ACTION_CHANGE_GUARD_MS));
});
afterEach(() => footTime.mockRestore());

// The set drawing is hidden from screen readers, so some queries must look at hidden elements too.
const hidden = { includeHiddenElements: true };

const setsOf = (db: Db, workoutId: string, position = 0) =>
  getWorkout(db, workoutId)?.exercises[position]?.sets ?? [];

/** The last time of the first exercise: 26/11, done as 25 × 10, 70 × 8, 72,5 × 8 and 75 × 6. */
function finishEarlierWorkout(db: Db, routineId: string): void {
  const startedAt = new Date(2026, 10, 26, 18).getTime();
  const id = startTestWorkout(db, { routineId, now: startedAt });
  const done = [
    [25_000, 10],
    [70_000, 8],
    [72_500, 8],
    [75_000, 6],
  ] as const;
  setsOf(db, id).forEach((set, index) => {
    const [loadGrams, reps] = done[index] ?? [0, 1];
    completeSet(db, set.id, { kind: set.kind, loadGrams, reps }, startedAt + (index + 1) * 60_000);
  });
  finishWorkout(db, id);
}

type Fixture = { db: Db; workoutId: string };

/** The first exercise has 1 warm-up and 3 work sets, the second one work set. */
function fixture(
  opts: { afterEarlier?: boolean; firstSets?: Parameters<typeof exerciseDraft>[2] } = {},
): Fixture {
  const db = seededDb();
  const routineId = saveTestRoutine(db, {
    variations: [
      {
        exercises: [
          exerciseDraft(
            db,
            'Remada curvada com barra',
            opts.firstSets ?? [warmupSet, workSet, workSet, workSet],
          ),
          exerciseDraft(db, 'Voador', [workSet]),
        ],
      },
    ],
  });
  if (opts.afterEarlier) finishEarlierWorkout(db, routineId);
  return { db, workoutId: startTestWorkout(db, { routineId }) };
}

/** Three exercises with one work set each: "Remada curvada com barra", "Voador" and "Agachamento livre". */
function threeFixture(): Fixture {
  const db = seededDb();
  const routineId = saveTestRoutine(db, {
    variations: [
      {
        exercises: ['Remada curvada com barra', 'Voador', 'Agachamento livre'].map((name) =>
          exerciseDraft(db, name, [workSet]),
        ),
      },
    ],
  });
  return { db, workoutId: startTestWorkout(db, { routineId }) };
}

/** Every set of the exercise at `position` done. */
function completeExercise({ db, workoutId }: Fixture, position: number): void {
  for (const set of setsOf(db, workoutId, position)) {
    completeSet(db, set.id, { kind: set.kind, loadGrams: 20_000, reps: 10 });
  }
}

async function renderLogSet({ db, workoutId }: Fixture, position = 0) {
  mockParams = { id: workoutId, position: String(position) };
  return renderWithProviders(<LogSetScreen />, { db });
}

const press = (label: string) => fireEvent.press(screen.getByLabelText(label));
const conclude = () => fireEvent.press(screen.getByRole('button', { name: 'Concluir série' }));
const column = (setId: string) => within(screen.getByTestId(`plate-bar-item-${setId}`));

/**
 * The card has no step buttons: a number is changed on its edit screen, where "−" and "+" step it,
 * and kept with OK. This does that for one press of `label` (or `times` of them).
 */
async function stepValue(
  label:
    | 'Aumentar carga'
    | 'Diminuir carga'
    | 'Aumentar repetições'
    | 'Diminuir repetições'
    | 'Aumentar tempo'
    | 'Diminuir tempo',
  times = 1,
) {
  const field = label.split(' ')[1];
  const open = field === 'carga' ? /^Carga, / : field === 'tempo' ? /^Tempo, / : /^Repetições, /;
  await fireEvent.press(screen.getByLabelText(open));
  for (let index = 0; index < times; index += 1) await press(label);
  await press('OK');
}

/** The number on the edit screen, as typed. (The keys of the pad write digits too, so it has its own id.) */
const typed = () => screen.getByTestId('edit-number');

const COMPARE = 'Comparar com a última vez';
const SETTINGS = 'Ajustes do aparelho';
/** The exercise of the first position of `fixture()`. */
const FIRST_EXERCISE = 'Remada curvada com barra';
const openMenu = () => press('Menu do exercício');
/** Turns the comparison on from the switch of the menu, then closes the menu. */
async function showComparison() {
  await openMenu();
  await fireEvent.press(screen.getByRole('switch', { name: COMPARE }));
  await fireEvent.press(screen.getByText('Fechar'));
}
/** The way the user skips: the menu, "Pular exercício", then "Pular" on the confirmation. */
async function skipFromSheet() {
  await openMenu();
  await fireEvent.press(screen.getByRole('button', { name: 'Pular exercício' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Pular' }));
}

/** Walking to another exercise is done from the exercise menu, at its end (mockup 73). */
async function chooseFromMenu(label: 'Próximo exercício' | 'Exercício anterior') {
  await openMenu();
  await fireEvent.press(screen.getByRole('button', { name: label }));
}
const nextExercise = () => chooseFromMenu('Próximo exercício');
const previousExercise = () => chooseFromMenu('Exercício anterior');

async function chooseKind(name: 'Aquecimento' | 'Trabalho') {
  await fireEvent.press(screen.getByRole('radio', { name }));
}

/** The X on the plate of the done set open to be corrected (mockup 242), "Remover Trab. 1". */
const REMOVE_X = /^Remover (Aquec|Trab)\. \d+$/;

describe('LogSetScreen', () => {
  it('opens on the first pending set, with its number, kind and the set count', async () => {
    await renderLogSet(fixture());

    // No arrows and no "Exercício 1 de 2": the exercise is changed from its menu.
    expect(screen.queryByText(/^Exercício \d+ de \d+$/)).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Ir para o (próximo exercício|exercício anterior)/)).toBeNull();
    expect(screen.getByText('Remada curvada com barra')).toBeOnTheScreen();
    expect(screen.getByText('Costas')).toBeOnTheScreen();
    expect(screen.getByText('4 séries: 1 aquec. + 3 trab.')).toBeOnTheScreen();
    expect(screen.getByText('1ª série')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Aquecimento' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Trabalho' })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Resumo do treino' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Carga, 20 kg, toque para digitar')).toBeOnTheScreen();
    expect(screen.getByLabelText('Repetições, 12, toque para digitar')).toBeOnTheScreen();
  });

  it('writes "Resumo" on the back pill and keeps "Resumo do treino" for the screen reader (D8, mockup 147)', async () => {
    await renderLogSet(fixture());
    const pill = screen.getByRole('button', { name: 'Resumo do treino' });
    expect(within(pill).getByText('Resumo')).toBeOnTheScreen();
    expect(within(pill).queryByText('Resumo do treino')).toBeNull();
  });

  it('draws the dumbbell bar in mini-cards (D1, mockup 141)', async () => {
    await renderLogSet(fixture());
    expect(screen.getAllByTestId(/^plate-bar-item-.*-card$/).length).toBeGreaterThan(0);
  });

  it('goes back to the previous screen from "Resumo do treino"', async () => {
    await renderLogSet(fixture());
    await fireEvent.press(screen.getByRole('button', { name: 'Resumo do treino' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('fills the fields from the last time and writes last time under each plate', async () => {
    const setup = fixture({ afterEarlier: true });
    await renderLogSet(setup);

    expect(screen.getByLabelText('Carga, 25 kg, toque para digitar')).toBeOnTheScreen();
    expect(screen.getByLabelText('Repetições, 10, toque para digitar')).toBeOnTheScreen();

    await showComparison();
    const [warmup, work1, , work3] = setsOf(setup.db, setup.workoutId);
    expect(column(warmup?.id ?? '').getByText('26/11', hidden)).toBeOnTheScreen();
    expect(column(warmup?.id ?? '').getByText('25', hidden)).toBeOnTheScreen();
    expect(column(work1?.id ?? '').getByText('70', hidden)).toBeOnTheScreen();
    expect(column(work3?.id ?? '').getByText('75', hidden)).toBeOnTheScreen();
    expect(column(work3?.id ?? '').getByText('6', hidden)).toBeOnTheScreen();
  });

  it('starts with the comparison hidden and shows the last-time column once the menu switch is on', async () => {
    const setup = fixture({ afterEarlier: true });
    await renderLogSet(setup);
    const [warmup] = setsOf(setup.db, setup.workoutId);

    expect(screen.queryByText('26/11', hidden)).not.toBeOnTheScreen();
    expect(column(warmup?.id ?? '').getByText('carga', hidden)).toBeOnTheScreen();
    expect(column(warmup?.id ?? '').getByText('reps', hidden)).toBeOnTheScreen();

    await showComparison();

    expect(screen.getAllByText('26/11', hidden).length).toBeGreaterThan(0);
    expect(column(warmup?.id ?? '').getByText('hoje', hidden)).toBeOnTheScreen();

    await showComparison();
    expect(screen.queryByText('26/11', hidden)).not.toBeOnTheScreen();
  });

  it('opens the comparison off on every exercise', async () => {
    const setup = fixture({ afterEarlier: true });
    const first = await renderLogSet(setup);
    await showComparison();
    expect(screen.getAllByText('26/11', hidden).length).toBeGreaterThan(0);

    // Going on to another exercise and coming back opens screens that start from nothing.
    await first.unmount();
    await renderLogSet(setup, 1);
    expect(screen.queryByText('26/11', hidden)).not.toBeOnTheScreen();
    await screen.unmount();
    await renderLogSet(setup, 0);

    expect(screen.queryByText('26/11', hidden)).not.toBeOnTheScreen();
    await openMenu();
    expect(screen.getByRole('switch', { name: COMPARE })).not.toBeChecked();
  });

  it('has no comparison item for an exercise never done', async () => {
    await renderLogSet(fixture({ afterEarlier: true }), 1);

    expect(screen.getByText('Voador')).toBeOnTheScreen();
    await openMenu();
    expect(screen.queryByRole('switch', { name: COMPARE })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Trocar exercício' })).toBeOnTheScreen();
  });

  it('records the set, writes its values under the plate and moves to the next pending one', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    const [warmup] = setsOf(setup.db, setup.workoutId);

    await stepValue('Aumentar carga');
    await conclude();

    const [saved] = setsOf(setup.db, setup.workoutId);
    expect(saved).toMatchObject({ kind: 'warmup', loadGrams: 22_500, reps: 12 });
    expect(saved?.completedAt).not.toBeNull();
    expect(column(warmup?.id ?? '').getByText('22,5', hidden)).toBeOnTheScreen();
    expect(column(warmup?.id ?? '').getByText('12', hidden)).toBeOnTheScreen();
    expect(screen.getByText('1ª série')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Trabalho' })).toBeChecked();
    expect(screen.getByLabelText('Carga, 80 kg, toque para digitar')).toBeOnTheScreen();
    expect(screen.getByLabelText('Repetições, 10, toque para digitar')).toBeOnTheScreen();
  });

  it('records one set when "Concluir série" is pressed twice', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    const button = screen.getByRole('button', { name: 'Concluir série' });

    // Both taps arrive before the screen draws again.
    await act(async () => {
      await fireEvent.press(button);
      await fireEvent.press(button);
    });

    const done = setsOf(setup.db, setup.workoutId).filter((set) => set.completedAt !== null);
    expect(done).toHaveLength(1);
  });

  describe('with a double tap', () => {
    it('ignores a second "Concluir série" that arrives after the redraw, inside the cooldown', async () => {
      const setup = fixture();
      await renderLogSet(setup);
      clock.mockReturnValue(10_000);

      await conclude();
      // The card now shows the next set, already filled: the second tap of the same double tap.
      expect(screen.getByRole('radio', { name: 'Trabalho' })).toBeChecked();
      clock.mockReturnValue(10_000 + WRITE_COOLDOWN_MS - 1);
      await conclude();

      const done = setsOf(setup.db, setup.workoutId).filter((set) => set.completedAt !== null);
      expect(done).toHaveLength(1);

      clock.mockReturnValue(10_000 + WRITE_COOLDOWN_MS);
      await conclude();
      expect(
        setsOf(setup.db, setup.workoutId).filter((set) => set.completedAt !== null),
      ).toHaveLength(2);
    });

    it('ignores a second skip inside the cooldown, and skips again after it', async () => {
      const setup = fixture();
      await renderLogSet(setup);
      clock.mockReturnValue(10_000);

      await skipFromSheet();
      clock.mockReturnValue(10_000 + WRITE_COOLDOWN_MS - 1);
      await skipFromSheet();

      expect(mockReplace).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/1`);

      clock.mockReturnValue(10_000 + WRITE_COOLDOWN_MS);
      await skipFromSheet();
      expect(mockReplace).toHaveBeenCalledTimes(2);
    });

    it('ignores a skip right after a set was recorded', async () => {
      const setup = fixture();
      await renderLogSet(setup);
      clock.mockReturnValue(10_000);

      await conclude();
      await skipFromSheet();

      expect(getWorkout(setup.db, setup.workoutId)?.exercises[0]?.skipped).toBe(false);
      expect(mockReplace).not.toHaveBeenCalled();
    });
  });

  it('keeps everything after the screen is mounted again', async () => {
    const setup = fixture();
    const first = await renderLogSet(setup);
    await conclude();
    await first.unmount();

    await renderLogSet(setup);

    const [warmup, work1] = setsOf(setup.db, setup.workoutId);
    expect(column(warmup?.id ?? '').getByText('20', hidden)).toBeOnTheScreen();
    expect(column(warmup?.id ?? '').getByText('12', hidden)).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Trabalho' })).toBeChecked();
    expect(screen.getByText('1ª série')).toBeOnTheScreen();
    expect(screen.getByTestId(`plate-bar-item-${work1?.id}`)).toBeOnTheScreen();
    expect(screen.getByLabelText('Carga, 80 kg, toque para digitar')).toBeOnTheScreen();
  });

  it('changes the current pending set kind in place instead of jumping to another set', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    const [first] = setsOf(setup.db, setup.workoutId);

    // Starts on Aquec. 1 (set-0); switching to Trabalho changes this exact set in place.
    await chooseKind('Trabalho');
    expect(screen.getByText('1ª série')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Trabalho' })).toBeChecked();
    for (const label of ['Trab. 1', 'Trab. 2', 'Trab. 3', 'Trab. 4']) {
      expect(screen.getByText(label, hidden)).toBeOnTheScreen();
    }
    expect(screen.queryByText('Aquec. 1', hidden)).not.toBeOnTheScreen();

    await conclude();

    const sets = setsOf(setup.db, setup.workoutId);
    expect(sets[0]?.id).toBe(first?.id);
    expect(sets.map((set) => set.kind)).toEqual(['work', 'work', 'work', 'work']);
    expect(sets.map((set) => set.completedAt !== null)).toEqual([true, false, false, false]);
    expect(screen.getByText('4 séries: 4 trab.')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Trabalho' })).toBeChecked();
    expect(screen.getByText('2ª série')).toBeOnTheScreen();
  });

  it('reverts the current pending set kind when toggled back before concluding', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    await conclude();

    await chooseKind('Aquecimento');
    expect(screen.getByText('2ª série')).toBeOnTheScreen();
    for (const label of ['Aquec. 1', 'Aquec. 2', 'Trab. 1', 'Trab. 2']) {
      expect(screen.getByText(label, hidden)).toBeOnTheScreen();
    }

    await chooseKind('Trabalho');

    expect(screen.queryByText('Aquec. 2', hidden)).not.toBeOnTheScreen();
    expect(screen.getByText('1ª série')).toBeOnTheScreen();
    expect(setsOf(setup.db, setup.workoutId)).toHaveLength(4);
  });

  it('offers one more set after the last one, filled like the previous', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    // The dashed plate is there while the set of the turn is a stored one.
    expect(screen.getByText('série', hidden)).toBeOnTheScreen();
    await stepValue('Aumentar carga');
    await conclude();
    await conclude();
    await conclude();
    await stepValue('Aumentar carga');
    await conclude();
    // Every set is done: the card of a done exercise offers one more.
    await fireEvent.press(screen.getByRole('button', { name: 'Mais uma série' }));

    expect(screen.getByText('4ª série')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Trabalho' })).toBeChecked();
    expect(screen.getByLabelText('Carga, 82,5 kg, toque para digitar')).toBeOnTheScreen();
    expect(screen.getByLabelText('Repetições, 10, toque para digitar')).toBeOnTheScreen();
    // The tentative set is the last plate, so there is no dashed one after it.
    expect(screen.queryByLabelText('Acrescentar série', hidden)).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Mais opções' })).not.toBeOnTheScreen();

    await conclude();

    const sets = setsOf(setup.db, setup.workoutId);
    expect(sets).toHaveLength(5);
    expect(sets[4]).toMatchObject({ kind: 'work', planned: false, loadGrams: 82_500, reps: 10 });
    // Concluding the extra set brings the card of a done exercise back.
    expect(screen.getByText('Séries deste exercício feitas')).toBeOnTheScreen();
    expect(screen.getByText('5 de 5 séries')).toBeOnTheScreen();
  });

  it('shows the card of a done exercise once its last set is concluded', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    for (let done = 0; done < 4; done += 1) await conclude();

    expect(screen.getByText('Séries deste exercício feitas')).toBeOnTheScreen();
    expect(screen.getByText('4 de 4 séries')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mais uma série' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Concluir série' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Aquecimento' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Trabalho' })).not.toBeOnTheScreen();
    // The dashed plate follows the last one, and no plate is the set of the turn.
    expect(screen.getByLabelText('Acrescentar série', hidden)).toBeOnTheScreen();
  });

  it('opens one more set filled like the previous from "Mais uma série", as the dashed plate does', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    await stepValue('Aumentar carga');
    await conclude();
    await conclude();
    await conclude();
    await stepValue('Aumentar carga');
    await conclude();

    await fireEvent.press(screen.getByRole('button', { name: 'Mais uma série' }));

    expect(screen.queryByText('Séries deste exercício feitas')).not.toBeOnTheScreen();
    expect(screen.getByText('4ª série')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Trabalho' })).toBeChecked();
    expect(screen.getByLabelText('Carga, 82,5 kg, toque para digitar')).toBeOnTheScreen();
    expect(screen.getByLabelText('Repetições, 10, toque para digitar')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Acrescentar série', hidden)).not.toBeOnTheScreen();
    expect(setsOf(setup.db, setup.workoutId)).toHaveLength(4);

    await conclude();

    expect(setsOf(setup.db, setup.workoutId)).toHaveLength(5);
    expect(screen.getByText('5 de 5 séries')).toBeOnTheScreen();
  });

  it('opens one more set from the dashed plate of the card of a done exercise', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    for (let done = 0; done < 4; done += 1) await conclude();

    await fireEvent.press(screen.getByLabelText('Acrescentar série', hidden));

    expect(screen.queryByText('Séries deste exercício feitas')).not.toBeOnTheScreen();
    expect(screen.getByText('4ª série')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
  });

  it('opens a tentative set at the end from the dashed plate, with the kind that is on', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    const [, work1] = setsOf(setup.db, setup.workoutId);
    await fireEvent.press(screen.getByTestId(`plate-bar-item-${work1?.id}`));

    await fireEvent.press(screen.getByLabelText('Acrescentar série', hidden));

    expect(screen.getByText('4ª série')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Trabalho' })).toBeChecked();
    expect(screen.getByText('Trab. 4', hidden)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Acrescentar série', hidden)).not.toBeOnTheScreen();
    expect(setsOf(setup.db, setup.workoutId)).toHaveLength(4);
  });

  it('keeps each set on its own load: lowering or raising one set never changes the next', async () => {
    // Last time the work sets were 70, 72,5 and 75 kg (user, 08/12/2026: "mudar uma não ajusta nenhuma outra").
    const setup = fixture({ afterEarlier: true });
    await renderLogSet(setup);

    await conclude();
    await stepValue('Diminuir carga', 2);
    await conclude();

    expect(screen.queryByText(/de hoje/)).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Carga, 72,5 kg, toque para digitar')).toBeOnTheScreen();
    expect(screen.getByLabelText('Repetições, 8, toque para digitar')).toBeOnTheScreen();

    await stepValue('Aumentar carga', 2);
    await conclude();

    expect(screen.getByLabelText('Carga, 75 kg, toque para digitar')).toBeOnTheScreen();
  });

  it('has no "última vez" phrase and no step buttons on the card', async () => {
    await renderLogSet(fixture({ afterEarlier: true }));

    expect(screen.queryByText(/última vez/)).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/^última vez/)).not.toBeOnTheScreen();
    expect(screen.queryByText('+ 2,5 kg')).not.toBeOnTheScreen();
    expect(screen.queryByText('− 2,5 kg')).not.toBeOnTheScreen();
    expect(screen.queryByText('+ 1')).not.toBeOnTheScreen();
    expect(screen.queryByText('+')).not.toBeOnTheScreen();
    expect(screen.queryByText('−')).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/^(Aumentar|Diminuir) /)).not.toBeOnTheScreen();
  });

  it('puts the load and the reps side by side, each in its half, with the difference on top and the selectors under', async () => {
    await renderLogSet(fixture({ afterEarlier: true }));
    await stepValue('Aumentar carga');

    const fields = screen.getByTestId('set-fields');
    expect(fields).toHaveStyle({ flexDirection: 'row' });
    const halves = fields.children.map((child) =>
      typeof child === 'string' ? child : child.props.testID,
    );
    expect(halves).toEqual(['load-column', 'reps-column']);
    const load = within(screen.getByTestId('load-column'));
    const reps = within(screen.getByTestId('reps-column'));
    // The load: the difference, the number with "kg", then the load type, centred under them.
    expect(load.getByTestId('load-diff', hidden)).toBeOnTheScreen();
    expect(load.getByText('kg')).toBeOnTheScreen();
    expect(load.getByRole('button', { name: 'Tipo de carga: peso total' })).toBeOnTheScreen();
    // The reps: the number with the selector of the measure; no load type.
    expect(reps.getByLabelText('Medida desta série: repetições')).toBeOnTheScreen();
    expect(reps.queryByRole('button', { name: /^Tipo de carga/ })).not.toBeOnTheScreen();
    // Both numbers still open the choice of measure and the edit screen from where they are.
    await press('Medida desta série: repetições');
    expect(screen.getByText('Como medir esta série')).toBeOnTheScreen();
  });

  it('shows "2,5 kg" after an up triangle in the green and "1 rep" after a down triangle in the red, left of each number, and tells them in the labels of the numbers', async () => {
    const setup = fixture({ afterEarlier: true });
    await renderLogSet(setup);

    // The first set is the same as last time: no difference anywhere.
    expect(screen.queryByTestId('diff-up', hidden)).not.toBeOnTheScreen();
    expect(screen.queryByTestId('diff-down', hidden)).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Carga, 25 kg, toque para digitar')).toBeOnTheScreen();

    await stepValue('Aumentar carga');
    await stepValue('Diminuir repetições');

    const load = within(screen.getByTestId('load-diff', hidden));
    expect(load.getByTestId('diff-up', hidden)).toHaveStyle({ borderBottomColor: colors.up });
    expect(load.getByText('2,5 kg', hidden)).toHaveStyle({ color: colors.up });
    const reps = within(screen.getByTestId('reps-diff', hidden));
    expect(reps.getByTestId('diff-down', hidden)).toHaveStyle({ borderTopColor: colors.danger });
    expect(reps.getByText('1 rep', hidden)).toHaveStyle({ color: colors.danger });
    expect(
      screen.getByLabelText('Carga, 27,5 kg, 2,5 kg a mais que na última vez, toque para digitar'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        'Repetições, 9, 1 repetição a menos que na última vez, toque para digitar',
      ),
    ).toBeOnTheScreen();
    // The triangles are drawn, not typed, and nothing says "última vez" aloud on its own.
    expect(screen.queryByText(/[▲▼]/)).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/^última vez/)).not.toBeOnTheScreen();
  });

  it('writes "2 reps" in the plural, and drops the triangle when the value comes back to last time’s', async () => {
    const setup = fixture({ afterEarlier: true });
    await renderLogSet(setup);

    await stepValue('Aumentar repetições');
    await stepValue('Aumentar repetições');
    expect(screen.getByText('2 reps', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('diff-up', hidden)).toBeOnTheScreen();

    await stepValue('Diminuir repetições');
    await stepValue('Diminuir repetições');
    expect(screen.queryByTestId('diff-up', hidden)).not.toBeOnTheScreen();
    expect(screen.queryByTestId('reps-diff', hidden)).not.toBeOnTheScreen();
  });

  it('shows the difference on the edit screen as it is typed, and on the card once OK puts it there (D2)', async () => {
    const setup = fixture({ afterEarlier: true });
    await renderLogSet(setup);

    await press('Carga, 25 kg, toque para digitar');
    for (const key of ['3', '0']) await press(key);
    // The edit screen compares the typed number with last time; the card behind it is not drawn.
    expect(within(screen.getByTestId('edit-diff')).getByText('5 kg')).toBeOnTheScreen();
    expect(screen.queryByTestId('load-diff', hidden)).not.toBeOnTheScreen();

    await press('OK');
    expect(
      within(screen.getByTestId('load-diff', hidden)).getByText('5 kg', hidden),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('diff-up', hidden)).toBeOnTheScreen();
  });

  it('shows no difference on the first time of an exercise, whatever the numbers', async () => {
    const first = fixture();
    await renderLogSet(first);

    expect(screen.queryByText(/última vez/)).not.toBeOnTheScreen();
    await stepValue('Aumentar carga');
    expect(screen.queryByTestId('diff-up', hidden)).not.toBeOnTheScreen();
    expect(screen.queryByTestId('diff-down', hidden)).not.toBeOnTheScreen();
    expect(screen.queryByTestId('load-diff', hidden)).not.toBeOnTheScreen();
  });

  it('types a load on the number pad and confirms it with OK', async () => {
    const setup = fixture();
    await renderLogSet(setup);

    await press('Carga, 20 kg, toque para digitar');

    // The whole screen is the edit screen (mockup 79 3+): context header shown, nothing of the set screen left.
    expect(screen.getByText('Carga · 1ª série')).toBeOnTheScreen();
    expect(screen.getByText('Remada curvada com barra')).toBeOnTheScreen();
    expect(screen.queryByTestId('plate-bar')).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Acrescentar série', hidden)).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Resumo do treino' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Pausar treino' })).not.toBeOnTheScreen();
    expect(screen.queryByText('1ª série')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Concluir série' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Menu do exercício' })).not.toBeOnTheScreen();
    for (const key of ['3', '0', 'Vírgula', '5']) await press(key);
    expect(typed()).toHaveTextContent('30,5');
    await press('OK');

    expect(screen.getByLabelText('Carga, 30,5 kg, toque para digitar')).toBeOnTheScreen();
    expect(screen.queryByLabelText('OK')).not.toBeOnTheScreen();
    expect(screen.getByTestId('plate-bar')).toBeOnTheScreen();
    expect(screen.getByText('Remada curvada com barra')).toBeOnTheScreen();

    await conclude();
    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ loadGrams: 30_500, reps: 12 });
  });

  it('starts a new number over on the first key, and a backspace first takes one character off the old one', async () => {
    await renderLogSet(fixture());

    await press('Repetições, 12, toque para digitar');
    expect(typed()).toHaveTextContent('12');
    await press('Apagar');
    expect(typed()).toHaveTextContent('1');
    // A key after a backspace continues the number: the pad is no longer fresh.
    await press('5');
    expect(typed()).toHaveTextContent('15');
    await press('OK');
    expect(screen.getByLabelText('Repetições, 15, toque para digitar')).toBeOnTheScreen();

    await press('Repetições, 15, toque para digitar');
    await press('9');
    expect(typed()).toHaveTextContent('9');
  });

  describe('a double tap across the switch of screens', () => {
    // The screen switch ignores touches for ACTION_CHANGE_GUARD_MS: the second tap of a double tap
    // lands on whatever the other screen has under the finger.
    let now = 50_000;
    beforeEach(() => {
      now = 50_000;
      footTime.mockImplementation(() => now);
    });

    it('ignores the pad, the step buttons and the back button for 500 ms after the edit screen opens', async () => {
      await renderLogSet(fixture());
      now += 10_000;
      await press('Repetições, 12, toque para digitar');

      now += 100;
      await press('3');
      await press('Aumentar repetições');
      await press('Voltar sem guardar');
      await press('OK');
      // Still on the edit screen, with the number as it was.
      expect(typed()).toHaveTextContent('12');
      expect(screen.getByRole('button', { name: 'OK' })).toBeOnTheScreen();

      now += ACTION_CHANGE_GUARD_MS - 100 - 1;
      await press('3');
      expect(typed()).toHaveTextContent('12');

      now += 1;
      await press('3');
      expect(typed()).toHaveTextContent('3');
    });

    it('ignores the set screen for 500 ms after OK closes the edit screen', async () => {
      await renderLogSet(fixture());
      now += 10_000;
      await press('Repetições, 12, toque para digitar');
      now += 10_000;
      await press('OK');

      now += 100;
      await press('Menu do exercício');
      await press('Repetições, 12, toque para digitar');
      await press('Medida desta série: repetições');
      await press('Resumo do treino');
      expect(mockBack).not.toHaveBeenCalled();
      expect(screen.queryByText('Ajustes do aparelho')).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'OK' })).not.toBeOnTheScreen();
      expect(screen.queryByText('Como medir esta série')).not.toBeOnTheScreen();

      now += ACTION_CHANGE_GUARD_MS;
      await press('Resumo do treino');
      expect(mockBack).toHaveBeenCalledTimes(1);
    });

    it('ignores "Resumo do treino" for 500 ms after the back button closes the edit screen, so the second tap does not leave', async () => {
      await renderLogSet(fixture());
      now += 10_000;
      await press('Repetições, 12, toque para digitar');
      now += 10_000;
      await press('Voltar sem guardar');

      now += 100;
      await press('Resumo do treino');
      expect(mockBack).not.toHaveBeenCalled();

      now += ACTION_CHANGE_GUARD_MS - 100 - 1;
      await press('Resumo do treino');
      expect(mockBack).not.toHaveBeenCalled();

      now += 1;
      await press('Resumo do treino');
      expect(mockBack).toHaveBeenCalledTimes(1);
    });

    it('ignores "Resumo do treino" for 500 ms after the hardware back closes the edit screen', async () => {
      const addListener = jest.spyOn(BackHandler, 'addEventListener');
      await renderLogSet(fixture());
      now += 10_000;
      await press('Repetições, 12, toque para digitar');
      now += 10_000;
      const handlers = addListener.mock.calls.map(([, handler]) => handler);
      await act(async () => {
        handlers[handlers.length - 1]?.({ type: 'hardwareBackPress', timeStamp: 0 });
      });

      now += 100;
      await press('Resumo do treino');
      expect(mockBack).not.toHaveBeenCalled();
      now += ACTION_CHANGE_GUARD_MS;
      await press('Resumo do treino');
      expect(mockBack).toHaveBeenCalledTimes(1);
      addListener.mockRestore();
    });
  });

  describe('leaving the edit screen without keeping the number', () => {
    it('does it on the hardware back button, which the screen takes only while the edit screen is open', async () => {
      const addListener = jest.spyOn(BackHandler, 'addEventListener');
      await renderLogSet(fixture());
      expect(addListener).not.toHaveBeenCalled();
      await press('Repetições, 12, toque para digitar');
      await press('7');

      const handlers = addListener.mock.calls.map(([, handler]) => handler);
      let handled = false;
      await act(async () => {
        handled =
          handlers[handlers.length - 1]?.({ type: 'hardwareBackPress', timeStamp: 0 }) ?? false;
      });

      expect(handled).toBe(true);
      expect(screen.getByLabelText('Repetições, 12, toque para digitar')).toBeOnTheScreen();
      expect(screen.queryByLabelText('OK')).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Resumo do treino' })).toBeOnTheScreen();
      expect(mockBack).not.toHaveBeenCalled();
      addListener.mockRestore();
    });

    it('takes the hardware back listener off when the edit screen closes, and when the screen goes away', async () => {
      const addListener = jest.spyOn(BackHandler, 'addEventListener');
      const first = await renderLogSet(fixture());
      await press('Repetições, 12, toque para digitar');
      const subscription = addListener.mock.results[0]?.value as { remove: () => void };
      const remove = jest.spyOn(subscription, 'remove');
      await press('OK');
      expect(remove).toHaveBeenCalledTimes(1);

      await press('Repetições, 12, toque para digitar');
      const second = addListener.mock.results[1]?.value as { remove: () => void };
      const removeSecond = jest.spyOn(second, 'remove');
      await press('Voltar sem guardar');
      expect(removeSecond).toHaveBeenCalledTimes(1);

      await press('Repetições, 12, toque para digitar');
      const third = addListener.mock.results[2]?.value as { remove: () => void };
      const removeThird = jest.spyOn(third, 'remove');
      await first.unmount();
      expect(removeThird).toHaveBeenCalledTimes(1);
      addListener.mockRestore();
    });

    it('does it on the back button of the screen, with what was typed and stepped thrown away', async () => {
      const setup = fixture();
      await renderLogSet(setup);

      await press('Repetições, 12, toque para digitar');
      await press('Aumentar repetições');
      await press('Aumentar repetições');
      expect(typed()).toHaveTextContent('14');
      await press('Voltar sem guardar');

      expect(screen.getByLabelText('Repetições, 12, toque para digitar')).toBeOnTheScreen();
      expect(screen.queryByLabelText('OK')).not.toBeOnTheScreen();
      expect(mockBack).not.toHaveBeenCalled();
      await conclude();
      expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ reps: 12 });
    });

    it('does it with a typed load too', async () => {
      const setup = fixture();
      await renderLogSet(setup);

      await press('Carga, 20 kg, toque para digitar');
      for (const key of ['3', '0']) await press(key);
      await press('Voltar sem guardar');

      expect(screen.getByLabelText('Carga, 20 kg, toque para digitar')).toBeOnTheScreen();
      await conclude();
      expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ loadGrams: 20_000 });
    });

    it('takes the next edit from the number of the card, not from what was dropped', async () => {
      await renderLogSet(fixture());
      await press('Repetições, 12, toque para digitar');
      await press('9');
      await press('Voltar sem guardar');

      await press('Repetições, 12, toque para digitar');

      expect(typed()).toHaveTextContent('12');
    });
  });

  it('steps the number being typed when a step button is pressed, and says the step on it', async () => {
    const setup = fixture();
    await renderLogSet(setup);

    await press('Carga, 20 kg, toque para digitar');
    // The step of the exercise, written like a load.
    expect(screen.getByText('− 2,5 kg')).toBeOnTheScreen();
    expect(screen.getByText('+ 2,5 kg')).toBeOnTheScreen();
    // The display names the load type (D2); the first time of an exercise has nothing to compare.
    expect(screen.getByText('PESO TOTAL')).toBeOnTheScreen();
    await press('3');
    await press('0');
    expect(screen.queryByTestId('edit-diff')).toBeNull();
    await press('Aumentar carga');
    expect(typed()).toHaveTextContent('32,5');
    // The next digit starts a new number over, as on a fresh pad.
    await press('7');
    expect(typed()).toHaveTextContent('7');
    await press('Aumentar carga');
    expect(typed()).toHaveTextContent('9,5');
    await press('Diminuir carga');
    expect(typed()).toHaveTextContent('7');
    // With nothing typed, the step goes from the number the field had.
    await press('Apagar');
    await press('Apagar');
    await press('Aumentar carga');
    expect(typed()).toHaveTextContent('22,5');
    // Nothing is written to the card until OK.
    await press('Voltar sem guardar');
    expect(screen.getByLabelText('Carga, 20 kg, toque para digitar')).toBeOnTheScreen();

    await press('Carga, 20 kg, toque para digitar');
    await press('Aumentar carga');
    await press('OK');
    expect(screen.getByLabelText('Carga, 22,5 kg, toque para digitar')).toBeOnTheScreen();
    await conclude();
    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ loadGrams: 22_500, reps: 12 });
  });

  it('steps the reps by one on their edit screen, and says it on the buttons', async () => {
    await renderLogSet(fixture());
    await press('Repetições, 12, toque para digitar');
    expect(screen.getByText('− 1')).toBeOnTheScreen();
    expect(screen.getByText('+ 1')).toBeOnTheScreen();
    await press('Diminuir repetições');
    expect(typed()).toHaveTextContent('11');
  });

  it('stops the steps at the limits of the field being edited', async () => {
    const setup = fixture({ firstSets: [{ kind: 'work', loadGrams: 0, reps: 1 }] });
    await renderLogSet(setup);

    await press('Carga, 0 kg, toque para digitar');
    expect(screen.getByLabelText('Diminuir carga')).toBeDisabled();
    await press('Voltar sem guardar');
    await press('Repetições, 1, toque para digitar');
    expect(screen.getByLabelText('Diminuir repetições')).toBeDisabled();
    expect(screen.getByLabelText('Aumentar repetições')).toBeEnabled();
  });

  it('does not let a set be recorded without reps', async () => {
    const setup = fixture({ firstSets: [{ kind: 'work', loadGrams: null, reps: null }] });
    await renderLogSet(setup);
    const button = () => screen.getByRole('button', { name: 'Concluir série' });
    expect(button()).toBeDisabled();

    await stepValue('Aumentar carga');
    expect(button()).toBeDisabled();
    await fireEvent.press(button());
    expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).toBeNull();

    await stepValue('Aumentar repetições');
    expect(button()).toBeEnabled();
    await stepValue('Diminuir carga');
    await stepValue('Diminuir carga');
    // A load of zero is a load.
    expect(screen.getByLabelText('Carga, 0 kg, toque para digitar')).toBeOnTheScreen();
    expect(button()).toBeEnabled();
  });

  it('corrects a done set with "Salvar correção", keeping when it was done', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    await conclude();
    const [warmup] = setsOf(setup.db, setup.workoutId);
    const doneAt = warmup?.completedAt;

    await fireEvent.press(screen.getByTestId(`plate-bar-item-${warmup?.id}`));

    const save = () => screen.getByRole('button', { name: 'Salvar correção' });
    expect(save()).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Concluir série' })).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Carga, 20 kg, toque para digitar')).toBeOnTheScreen();
    await stepValue('Aumentar carga');
    expect(save()).toBeEnabled();
    await fireEvent.press(save());

    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({
      loadGrams: 22_500,
      reps: 12,
      completedAt: doneAt,
    });
    // The screen does not move on its own to another exercise: it goes back to the set of the turn.
    expect(screen.getByText('Remada curvada com barra')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
  });

  it('has no three-dots menu on the set card', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    expect(screen.queryByLabelText('Mais opções')).not.toBeOnTheScreen();

    await conclude();
    const [warmup] = setsOf(setup.db, setup.workoutId);
    await fireEvent.press(screen.getByTestId(`plate-bar-item-${warmup?.id}`));

    expect(screen.getByRole('button', { name: 'Salvar correção' })).toBeOnTheScreen();
    expect(screen.queryByLabelText('Mais opções')).not.toBeOnTheScreen();
  });

  it('shows the X on the plate of a done set, and the set leaves the workout (mockup 242)', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    // A set that is not done has no X, and no "Remover série" button is left under the card.
    expect(screen.queryByRole('button', { name: REMOVE_X })).not.toBeOnTheScreen();
    await conclude();
    const [warmup, work1] = setsOf(setup.db, setup.workoutId);
    await fireEvent.press(screen.getByTestId(`plate-bar-item-${warmup?.id}`));
    expect(screen.getByRole('button', { name: 'Salvar correção' })).toBeOnTheScreen();

    expect(screen.queryByText('Remover série')).not.toBeOnTheScreen();
    const remove = within(screen.getByTestId(`plate-bar-item-${warmup?.id}`)).getByRole('button', {
      name: 'Remover Aquec. 1',
    });
    await fireEvent.press(remove);

    const sets = setsOf(setup.db, setup.workoutId);
    expect(sets).toHaveLength(3);
    expect(sets.map((set) => set.id)).not.toContain(warmup?.id);
    expect(screen.getByText('3 séries: 3 trab.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Salvar correção' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: REMOVE_X })).not.toBeOnTheScreen();
    // Back to the set of the turn, the first of the ones that are left.
    expect(screen.getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Trabalho' })).toBeChecked();
    expect(screen.getByTestId(`plate-bar-item-${work1?.id}`)).toBeOnTheScreen();
  });

  it('does not show the X while the number pad is open, and shows it again after', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    await conclude();
    const [warmup] = setsOf(setup.db, setup.workoutId);
    await fireEvent.press(screen.getByTestId(`plate-bar-item-${warmup?.id}`));
    const remove = () => screen.queryByRole('button', { name: REMOVE_X });
    expect(remove()).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText(/^Repetições, .*, toque para digitar$/));

    expect(screen.getByRole('button', { name: 'OK' })).toBeOnTheScreen();
    expect(remove()).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'OK' }));
    expect(remove()).toBeOnTheScreen();
    expect(setsOf(setup.db, setup.workoutId)).toHaveLength(4);
  });

  it('shows no X on the only set of an exercise', async () => {
    const setup = fixture();
    await renderLogSet(setup, 1);
    await conclude();
    const [only] = setsOf(setup.db, setup.workoutId, 1);
    await fireEvent.press(screen.getByTestId(`plate-bar-item-${only?.id}`));

    expect(screen.queryByRole('button', { name: REMOVE_X })).not.toBeOnTheScreen();
    expect(setsOf(setup.db, setup.workoutId, 1).map((set) => set.id)).toEqual([only?.id]);
    expect(screen.getByRole('button', { name: 'Salvar correção' })).toBeOnTheScreen();
  });

  it('removes a done set of an ended workout without changing its times', async () => {
    const setup = fixture();
    const [warmup, work1] = setsOf(setup.db, setup.workoutId);
    const at = new Date(2026, 10, 30, 18, 30).getTime();
    completeSet(setup.db, warmup?.id ?? '', { kind: 'warmup', loadGrams: 25_000, reps: 12 }, at);
    completeSet(
      setup.db,
      work1?.id ?? '',
      { kind: 'work', loadGrams: 72_500, reps: 10 },
      at + 60_000,
    );
    finishWorkout(setup.db, setup.workoutId);
    const before = getWorkout(setup.db, setup.workoutId);
    expect(before?.status).not.toBe('in_progress');
    await renderLogSet(setup);

    await fireEvent.press(screen.getByTestId(`plate-bar-item-${work1?.id}`));
    await fireEvent.press(screen.getByRole('button', { name: REMOVE_X }));

    const after = getWorkout(setup.db, setup.workoutId);
    expect(after?.exercises[0]?.sets.map((set) => set.id)).not.toContain(work1?.id);
    expect(after).toMatchObject({
      status: before?.status,
      startedAt: before?.startedAt,
      endedAt: before?.endedAt,
      elapsedMs: before?.elapsedMs,
      lastSetAt: before?.lastSetAt,
      elapsedAtLastSetMs: before?.elapsedAtLastSetMs,
    });
  });

  it('hides the menu button while the number pad is open', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    expect(screen.getByRole('button', { name: 'Menu do exercício' })).toBeOnTheScreen();

    await press('Carga, 20 kg, toque para digitar');
    await press('7');
    expect(screen.getByRole('button', { name: 'OK' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Menu do exercício' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'OK' }));
    expect(screen.getByRole('button', { name: 'Menu do exercício' })).toBeOnTheScreen();
  });

  describe('the exercise menu', () => {
    it('has only "Resumo do treino" and the pause at the top', async () => {
      await renderLogSet(fixture());

      expect(screen.getByRole('button', { name: 'Resumo do treino' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Pausar treino' })).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Editar exercício' })).not.toBeOnTheScreen();
    });

    it('has no history button on the set count line any more', async () => {
      await renderLogSet(fixture({ afterEarlier: true }));

      expect(screen.queryByLabelText('Mostrar a última vez')).not.toBeOnTheScreen();
      expect(screen.queryByLabelText('Esconder a última vez')).not.toBeOnTheScreen();
    });

    it('draws the button on the set count line, 44 by 44 with the three dots lying down', async () => {
      await renderLogSet(fixture());

      const button = screen.getByRole('button', { name: 'Menu do exercício' });
      expect(button).toHaveStyle({
        width: 44,
        height: 44,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.line2,
      });
      expect(within(button).getByTestId('exercise-menu-icon', hidden)).toBeOnTheScreen();
      // It sits on the line of "4 séries: 1 aquec. + 3 trab.", at its right.
      expect(screen.getByText('4 séries: 1 aquec. + 3 trab.')).toBeOnTheScreen();
    });

    it('opens the menu from the button of the set count, with the name, the four items in order and "Fechar"', async () => {
      await renderLogSet(fixture({ afterEarlier: true }));
      expect(screen.queryByRole('button', { name: 'Trocar exercício' })).not.toBeOnTheScreen();

      await openMenu();

      // The name is on the screen twice now: the heading and the sheet title.
      expect(screen.getAllByText('Remada curvada com barra')).toHaveLength(2);
      const names = [SETTINGS, COMPARE, 'Trocar exercício', 'Pular exercício'];
      const rows = screen.getAllByRole(/^(switch|button)$/, { name: new RegExp(names.join('|')) });
      expect(rows.map((row) => row.props.accessibilityRole)).toEqual([
        'button',
        'switch',
        'button',
        'button',
      ]);
      expect(screen.getByRole('button', { name: SETTINGS })).toBeOnTheScreen();
      expect(screen.getByText('nenhum ajuste anotado')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Trocar exercício' })).toBeOnTheScreen();
      expect(screen.getByRole('switch', { name: COMPARE })).not.toBeChecked();
      expect(screen.getByText('Fechar')).toBeOnTheScreen();
      expect(screen.queryByText('Cancelar')).not.toBeOnTheScreen();
    });

    it('turns the comparison on and off from the switch, keeping the sheet open', async () => {
      const setup = fixture({ afterEarlier: true });
      await renderLogSet(setup);
      await openMenu();
      expect(screen.queryByText('26/11', hidden)).not.toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('switch', { name: COMPARE }));

      expect(screen.getByRole('switch', { name: COMPARE })).toBeChecked();
      expect(screen.getByRole('button', { name: 'Pular exercício' })).toBeOnTheScreen();
      expect(screen.getAllByText('26/11', hidden).length).toBeGreaterThan(0);

      await fireEvent.press(screen.getByRole('switch', { name: COMPARE }));

      expect(screen.getByRole('switch', { name: COMPARE })).not.toBeChecked();
      expect(screen.getByRole('button', { name: 'Pular exercício' })).toBeOnTheScreen();
      expect(screen.queryByText('26/11', hidden)).not.toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('switch', { name: COMPARE }));
      await fireEvent.press(screen.getByText('Fechar'));
      expect(screen.queryByRole('button', { name: 'Pular exercício' })).not.toBeOnTheScreen();
      // Closing the menu leaves the comparison as it was.
      expect(screen.getAllByText('26/11', hidden).length).toBeGreaterThan(0);
    });

    it('closes on the backdrop', async () => {
      await renderLogSet(fixture());
      await openMenu();

      // The backdrop and the button under the list both carry the name "Fechar"; the backdrop is first.
      const [backdrop] = screen.getAllByRole('button', { name: 'Fechar' });
      if (!backdrop) throw new Error('expected the backdrop');
      await fireEvent.press(backdrop);

      expect(screen.queryByRole('button', { name: 'Pular exercício' })).not.toBeOnTheScreen();
    });

    it('offers the machine settings and the comparison in an ended workout, never the swap or the skip', async () => {
      const withEarlier = fixture({ afterEarlier: true });
      const [first] = setsOf(withEarlier.db, withEarlier.workoutId);
      completeSet(withEarlier.db, first?.id ?? '', { kind: 'warmup', loadGrams: 20_000, reps: 12 });
      finishWorkout(withEarlier.db, withEarlier.workoutId);
      const ended = await renderLogSet(withEarlier);

      await openMenu();
      expect(screen.getByRole('button', { name: SETTINGS })).toBeOnTheScreen();
      expect(screen.getByRole('switch', { name: COMPARE })).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Trocar exercício' })).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Pular exercício' })).not.toBeOnTheScreen();
      await ended.unmount();

      // Nothing was done before, so there is no last time: the menu button is there all the same,
      // with the machine settings only.
      const alone = fixture();
      const [set] = setsOf(alone.db, alone.workoutId);
      completeSet(alone.db, set?.id ?? '', { kind: 'warmup', loadGrams: 20_000, reps: 12 });
      finishWorkout(alone.db, alone.workoutId);
      await renderLogSet(alone);
      expect(screen.getByRole('button', { name: 'Voltar' })).toBeOnTheScreen();
      await openMenu();
      expect(screen.getByRole('button', { name: SETTINGS })).toBeOnTheScreen();
      expect(screen.queryByRole('switch', { name: COMPARE })).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Trocar exercício' })).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Pular exercício' })).not.toBeOnTheScreen();
    });

    it('heads the menu with the place of the workout under the exercise name, and nothing without place', async () => {
      const setup = fixture();
      const place = createPlace(setup.db, 'Smart Fit Centro').id;
      const withoutPlace = await renderLogSet(setup);
      await openMenu();
      expect(screen.queryByText('Smart Fit Centro')).not.toBeOnTheScreen();
      await withoutPlace.unmount();

      setWorkoutPlace(setup.db, setup.workoutId, place);
      await renderLogSet(setup);
      // The place is not on the screen until the menu opens.
      expect(screen.queryByText('Smart Fit Centro')).not.toBeOnTheScreen();
      await openMenu();
      expect(screen.getByText('Smart Fit Centro')).toBeOnTheScreen();
    });

    it('opens "Ajustes do aparelho" from the menu, closing the menu', async () => {
      const setup = fixture();
      const place = createPlace(setup.db, 'Smart Fit Centro').id;
      setWorkoutPlace(setup.db, setup.workoutId, place);
      saveMachineSettings(setup.db, {
        exerciseId: exerciseId(setup.db, FIRST_EXERCISE),
        placeId: place,
        settings: [{ name: 'Altura do banco', value: '4' }],
      });
      await renderLogSet(setup);
      await openMenu();

      await fireEvent.press(screen.getByRole('button', { name: SETTINGS }));

      expect(screen.queryByRole('button', { name: 'Pular exercício' })).not.toBeOnTheScreen();
      expect(screen.getByText(`${FIRST_EXERCISE} · Smart Fit Centro`)).toBeOnTheScreen();
      expect(screen.getByText('Altura do banco')).toBeOnTheScreen();
      expect(screen.getByText('4')).toBeOnTheScreen();
      expect(screen.getByText('Fechar')).toBeOnTheScreen();
      expect(screen.getByText('Editar')).toBeOnTheScreen();

      await fireEvent.press(screen.getByText('Fechar'));
      expect(screen.queryByText('Editar')).not.toBeOnTheScreen();
      expect(screen.queryByText('Altura do banco')).not.toBeOnTheScreen();
    });

    it('saves the first settings of the exercise at the place, and they become its default', async () => {
      const setup = fixture();
      const place = createPlace(setup.db, 'Smart Fit Centro').id;
      setWorkoutPlace(setup.db, setup.workoutId, place);
      const id = exerciseId(setup.db, FIRST_EXERCISE);
      await renderLogSet(setup);
      await openMenu();
      await fireEvent.press(screen.getByRole('button', { name: SETTINGS }));

      // Nothing noted: the sheet opens straight on the fields.
      await fireEvent.changeText(screen.getByLabelText('Valor de Altura do banco'), '4');
      await fireEvent.press(screen.getByText('Salvar'));

      const seat = [{ name: 'Altura do banco', value: '4' }];
      expect(getMachineSettings(setup.db, id, null).settings).toEqual(seat);
      expect(getMachineSettings(setup.db, id, place)).toEqual({
        settings: seat,
        fromDefault: false,
        leftEmpty: false,
      });
      // The sheet went back to reading what was saved, and the screen stays where it was.
      expect(screen.getByText('Editar')).toBeOnTheScreen();
      expect(screen.getByText('4')).toBeOnTheScreen();
      expect(listErrors(setup.db)).toEqual([]);
    });

    describe('the yellow dot of the menu button', () => {
      const DOT = 'exercise-menu-dot';
      const seat = { name: 'Altura do banco', value: '4' };
      const back = { name: 'Encosto', value: '2' };

      /** The workout of the fixture at a new place; the exercise on the screen is `FIRST_EXERCISE`. */
      function atPlace(setup: Fixture, name = 'Smart Fit Centro') {
        const placeId = createPlace(setup.db, name).id;
        setWorkoutPlace(setup.db, setup.workoutId, placeId);
        return { placeId, id: exerciseId(setup.db, FIRST_EXERCISE) };
      }

      it('is not there for an exercise with nothing noted, and the button speaks only its name', async () => {
        await renderLogSet(fixture());

        const button = screen.getByRole('button', { name: 'Menu do exercício' });
        expect(screen.queryByTestId(DOT, hidden)).not.toBeOnTheScreen();
        expect(button.props.accessibilityValue?.text).toBeUndefined();
      });

      it('shows when the place has settings, on the button, 8 by 8 in the accent colour', async () => {
        const setup = fixture();
        const { placeId, id } = atPlace(setup);
        saveMachineSettings(setup.db, { exerciseId: id, placeId, settings: [seat] });
        await renderLogSet(setup);

        const button = screen.getByRole('button', { name: 'Menu do exercício' });
        const dot = within(button).getByTestId(DOT, hidden);
        expect(dot).toHaveStyle({
          position: 'absolute',
          top: 7,
          right: 7,
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: colors.accent,
        });
        expect(button.props.accessibilityValue).toEqual({ text: 'com ajustes do aparelho' });
        expect(screen.getByRole('button', { name: 'Menu do exercício' })).toBeOnTheScreen();
      });

      it('shows at a place that never saved, on the default that another place made', async () => {
        const setup = fixture();
        const other = createPlace(setup.db, 'Bluefit Savassi').id;
        const id = exerciseId(setup.db, FIRST_EXERCISE);
        saveMachineSettings(setup.db, { exerciseId: id, placeId: other, settings: [seat, back] });
        atPlace(setup);
        await renderLogSet(setup);

        expect(screen.getByTestId(DOT, hidden)).toBeOnTheScreen();
        await openMenu();
        expect(screen.getByText('2 ajustes do padrão')).toBeOnTheScreen();
      });

      it('shows in a workout without place, when the exercise has a default', async () => {
        const setup = fixture();
        const id = exerciseId(setup.db, FIRST_EXERCISE);
        saveMachineSettings(setup.db, { exerciseId: id, placeId: null, settings: [seat] });
        await renderLogSet(setup);

        expect(screen.getByTestId(DOT, hidden)).toBeOnTheScreen();
        await openMenu();
        expect(screen.getByText('1 ajuste')).toBeOnTheScreen();
      });

      it('goes away at a place left empty, even with a default, and comes back with the first setting', async () => {
        const setup = fixture();
        const { placeId, id } = atPlace(setup);
        saveMachineSettings(setup.db, { exerciseId: id, placeId: null, settings: [seat] });
        await renderLogSet(setup);
        expect(screen.getByTestId(DOT, hidden)).toBeOnTheScreen();

        // The place takes every row off.
        await openMenu();
        await fireEvent.press(screen.getByRole('button', { name: SETTINGS }));
        await fireEvent.press(screen.getByText('Editar'));
        await fireEvent.press(screen.getByLabelText('Tirar Altura do banco'));
        await fireEvent.press(screen.getByText('Salvar'));

        expect(getMachineSettings(setup.db, id, placeId).leftEmpty).toBe(true);
        expect(getMachineSettings(setup.db, id, null).settings).toEqual([seat]);
        await fireEvent.press(screen.getByText('Fechar'));
        expect(screen.queryByTestId(DOT, hidden)).not.toBeOnTheScreen();
        expect(
          screen.getByRole('button', { name: 'Menu do exercício' }).props.accessibilityValue?.text,
        ).toBeUndefined();
      });

      it('appears on the button as soon as the first settings are saved from the sheet', async () => {
        await renderLogSet(fixture());
        expect(screen.queryByTestId(DOT, hidden)).not.toBeOnTheScreen();

        await openMenu();
        await fireEvent.press(screen.getByRole('button', { name: SETTINGS }));
        await fireEvent.changeText(screen.getByLabelText('Valor de Encosto'), '2');
        await fireEvent.press(screen.getByText('Salvar'));
        await fireEvent.press(screen.getByText('Fechar'));

        expect(screen.getByTestId(DOT, hidden)).toBeOnTheScreen();
      });
    });

    it('says under "Ajustes do aparelho" how many settings there are and from where', async () => {
      const setup = fixture();
      const id = exerciseId(setup.db, FIRST_EXERCISE);
      const other = createPlace(setup.db, 'Bluefit Savassi').id;
      const here = createPlace(setup.db, 'Smart Fit Centro').id;
      saveMachineSettings(setup.db, {
        exerciseId: id,
        placeId: other,
        settings: [
          { name: 'Altura do banco', value: '4' },
          { name: 'Encosto', value: '2' },
        ],
      });
      setWorkoutPlace(setup.db, setup.workoutId, here);
      const onDefault = await renderLogSet(setup);
      await openMenu();
      expect(screen.getByText('2 ajustes do padrão')).toBeOnTheScreen();
      await onDefault.unmount();

      // The place with a list of its own.
      saveMachineSettings(setup.db, {
        exerciseId: id,
        placeId: here,
        settings: [{ name: 'Encosto', value: '3' }],
      });
      const own = await renderLogSet(setup);
      await openMenu();
      expect(screen.getByText('1 ajuste neste local')).toBeOnTheScreen();
      await own.unmount();

      // The place left empty on purpose.
      saveMachineSettings(setup.db, { exerciseId: id, placeId: here, settings: [] });
      await renderLogSet(setup);
      await openMenu();
      expect(screen.getByText('nenhum ajuste neste local')).toBeOnTheScreen();
    });

    it('reports a read of the settings that fails, shows nothing for it and does not block the workout', async () => {
      const setup = fixture();
      const spies = [
        jest.spyOn(console, 'error').mockImplementation(() => undefined),
        jest.spyOn(machineSettingsRepository, 'getMachineSettings').mockImplementation(() => {
          throw new Error('The stored machine settings are not valid JSON.');
        }),
      ];
      try {
        await renderLogSet(setup);

        expect(screen.getByTestId('toast').props['data-kind']).toBe('error');
        expect(listErrors(setup.db)).toHaveLength(1);
        expect(listErrors(setup.db)[0]).toMatchObject({
          screen: 'Registrar série',
          action: 'ler os ajustes do aparelho',
        });
        expect(screen.queryByTestId('exercise-menu-dot', hidden)).not.toBeOnTheScreen();
        await openMenu();
        expect(screen.getByText('nenhum ajuste anotado')).toBeOnTheScreen();
        await fireEvent.press(screen.getByText('Fechar'));
        await conclude();
        expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).not.toBeNull();
      } finally {
        // Not left to the next tests of this file, which read the real settings.
        spies.forEach((spy) => spy.mockRestore());
      }
    });
  });

  describe('during the workout', () => {
    it('replaces the foot button with "Continuar treino" while paused so no set is recorded', async () => {
      const setup = fixture();
      await renderLogSet(setup);

      await press('Pausar treino');
      expect(screen.queryByRole('button', { name: 'Concluir série', ...hidden })).toBeNull();
      expect(screen.getByRole('button', { name: 'Continuar treino' })).toBeOnTheScreen();

      expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).toBeNull();
      expect(screen.getByText(/Treino pausado às/)).toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Continuar treino' }));
      await conclude();
      expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).not.toBeNull();
    });

    it('closes the menu on "Fechar" and on its backdrop without doing anything', async () => {
      const setup = fixture();
      await renderLogSet(setup);
      await openMenu();

      await fireEvent.press(screen.getByText('Fechar'));

      expect(screen.queryByRole('button', { name: 'Pular exercício' })).not.toBeOnTheScreen();
      expect(getWorkout(setup.db, setup.workoutId)?.exercises[0]?.skipped).toBe(false);
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('takes no touch on the menu button while paused', async () => {
      await renderLogSet(fixture());
      expect(screen.getByRole('button', { name: 'Menu do exercício' })).toBeOnTheScreen();

      await press('Pausar treino');

      expect(screen.queryByRole('button', { name: 'Menu do exercício' })).not.toBeOnTheScreen();
      const menu = screen.getByRole('button', { name: 'Menu do exercício', ...hidden });
      await fireEvent.press(menu);
      expect(screen.queryByRole('button', { name: 'Pular exercício' })).not.toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Continuar treino' }));
      expect(screen.getByRole('button', { name: 'Menu do exercício' })).toBeOnTheScreen();
    });

    it('remembers the exercise the user moved to', async () => {
      const setup = fixture();
      expect(getWorkout(setup.db, setup.workoutId)?.currentPosition).toBe(0);

      await renderLogSet(setup, 1);
      expect(getWorkout(setup.db, setup.workoutId)?.currentPosition).toBe(1);

      await screen.unmount();
      await renderLogSet(setup, 0);
      expect(getWorkout(setup.db, setup.workoutId)?.currentPosition).toBe(0);
    });

    it('swaps from the menu, and warns when the exercise already has a done set', async () => {
      const setup = fixture();
      await renderLogSet(setup);

      await openMenu();
      await fireEvent.press(screen.getByRole('button', { name: 'Trocar exercício' }));

      const listed = ['Remada curvada com barra', 'Voador'].map((name) =>
        exerciseId(setup.db, name),
      );
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/pick-exercise',
        params: { mode: 'single', exclude: listed.join(',') },
      });
      // The sheet is closed once the choice is made.
      expect(screen.queryByRole('button', { name: 'Pular exercício' })).not.toBeOnTheScreen();

      await act(async () => deliverPickedIds([exerciseId(setup.db, 'Agachamento livre')]));

      expect(screen.getByText('Agachamento livre')).toBeOnTheScreen();
      expect(screen.queryByText('Remada curvada com barra')).not.toBeOnTheScreen();
      expect(getWorkout(setup.db, setup.workoutId)?.exercises[0]).toMatchObject({
        exerciseName: 'Agachamento livre',
        originalExerciseName: 'Remada curvada com barra',
      });
      // Swapping only changes the exercise: the screen stays where it is, and says nothing.
      expect(mockReplace).not.toHaveBeenCalled();
      expect(screen.queryByText(/trocado/i)).not.toBeOnTheScreen();

      // The planned numbers belonged to the old exercise, so the new one starts empty.
      await stepValue('Aumentar carga');
      await stepValue('Aumentar repetições');
      await conclude();

      // With a set done the option is still there; the blue warning comes at once, with no picker.
      mockPush.mockClear();
      await openMenu();
      await fireEvent.press(screen.getByRole('button', { name: 'Trocar exercício' }));
      expect(mockPush).not.toHaveBeenCalled();

      expect(
        screen.getByText('Este exercício já tem séries feitas e não pode ser trocado.'),
      ).toBeOnTheScreen();
      expect(screen.getByText('Agachamento livre')).toBeOnTheScreen();
    });

    describe('when the exercise is swapped', () => {
      const swapTo = async (setup: Fixture, name: string) => {
        await openMenu();
        await fireEvent.press(screen.getByRole('button', { name: 'Trocar exercício' }));
        await act(async () => deliverPickedIds([exerciseId(setup.db, name)]));
      };

      it('starts the new exercise from its own pre-fill, not from what was adjusted on the old one', async () => {
        const setup = fixture();
        await renderLogSet(setup);
        await stepValue('Aumentar carga');
        expect(screen.queryByLabelText('Carga, 20 kg, toque para digitar')).not.toBeOnTheScreen();

        await swapTo(setup, 'Agachamento livre');

        expect(screen.getByText('Agachamento livre')).toBeOnTheScreen();
        // The planned numbers belonged to the old exercise: the new one starts empty.
        expect(screen.getByLabelText('Carga, sem valor, toque para digitar')).toBeOnTheScreen();
      });

      it('forgets the measure chosen for the set on the old exercise', async () => {
        const setup = fixture();
        await renderLogSet(setup);
        await press('Medida desta série: repetições');
        await fireEvent.press(screen.getByRole('radio', { name: 'Tempo' }));
        expect(screen.getByRole('button', { name: 'Iniciar cronômetro' })).toBeOnTheScreen();

        await swapTo(setup, 'Agachamento livre');

        expect(screen.getByLabelText(/^Repetições,/)).toBeOnTheScreen();
        expect(screen.queryByRole('button', { name: 'Iniciar cronômetro' })).not.toBeOnTheScreen();
      });

      it('opens as repetitions when a timed set was marked and the exercise becomes one by repetitions', async () => {
        jest.useFakeTimers({ now: new Date(2026, 11, 1, 18, 42).getTime() });
        try {
          const db = seededDb();
          const timed = exerciseDraft(db, 'Abdominal infra', [workSet]);
          db.update(exercises)
            .set({ measure: 'time' })
            .where(eq(exercises.id, timed.exerciseId))
            .run();
          const routineId = saveTestRoutine(db, {
            variations: [{ exercises: [{ ...timed, measure: 'time' }] }],
          });
          const setup = { db, workoutId: startTestWorkout(db, { routineId }) };
          await renderLogSet(setup);
          await fireEvent.press(screen.getByRole('button', { name: 'digitar o tempo' }));
          await press('3');
          await press('0');
          await press('OK');
          expect(screen.getByLabelText('Tempo, 30 s, toque para digitar')).toBeOnTheScreen();

          await swapTo(setup, 'Agachamento livre');

          expect(screen.getByLabelText(/^Repetições,/)).toBeOnTheScreen();
          expect(screen.queryByLabelText(/^Tempo,/)).not.toBeOnTheScreen();
          expect(
            screen.queryByRole('button', { name: 'Iniciar cronômetro' }),
          ).not.toBeOnTheScreen();
        } finally {
          jest.useRealTimers();
        }
      });
    });

    it('shows the reason when the picked exercise cannot replace this one', async () => {
      const setup = fixture();
      await renderLogSet(setup);
      await openMenu();
      await fireEvent.press(screen.getByRole('button', { name: 'Trocar exercício' }));
      // A set done after the picker was opened (from another screen) makes the swap refused.
      const [first] = setsOf(setup.db, setup.workoutId);
      completeSet(setup.db, first?.id ?? '', { kind: 'warmup', loadGrams: 20_000, reps: 12 });

      await act(async () => deliverPickedIds([exerciseId(setup.db, 'Agachamento livre')]));

      expect(
        screen.getByText('Este exercício já tem séries feitas e não pode ser trocado.'),
      ).toBeOnTheScreen();
      expect(screen.getByText('Remada curvada com barra')).toBeOnTheScreen();
    });

    it('asks "Pular Remada curvada com barra?" and skips only on "Pular"', async () => {
      const setup = fixture();
      await renderLogSet(setup);

      await openMenu();
      await fireEvent.press(screen.getByRole('button', { name: 'Pular exercício' }));

      expect(screen.getByText('Pular Remada curvada com barra?')).toBeOnTheScreen();
      // Nothing happens before the answer.
      expect(getWorkout(setup.db, setup.workoutId)?.exercises[0]?.skipped).toBe(false);

      // Cancel: still on the exercise, not skipped.
      await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
      expect(screen.queryByText('Pular Remada curvada com barra?')).not.toBeOnTheScreen();
      expect(getWorkout(setup.db, setup.workoutId)?.exercises[0]?.skipped).toBe(false);
      expect(mockReplace).not.toHaveBeenCalled();
      expect(mockBack).not.toHaveBeenCalled();
      expect(screen.getByText('Remada curvada com barra')).toBeOnTheScreen();

      await openMenu();
      await fireEvent.press(screen.getByRole('button', { name: 'Pular exercício' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Pular' }));

      expect(getWorkout(setup.db, setup.workoutId)?.exercises[0]?.skipped).toBe(true);
      expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/1`);
      expect(mockBack).not.toHaveBeenCalled();
      expect(screen.queryByText('Pular Remada curvada com barra?')).not.toBeOnTheScreen();
    });

    describe('on "Próximo exercício" with no work set done', () => {
      const ASK = 'Pular Remada curvada com barra?';
      const REASON = 'Nenhuma série de trabalho foi feita neste exercício.';
      const next = nextExercise;

      it('asks "Pular Remada curvada com barra?" with the reason on "Próximo exercício"', async () => {
        const setup = fixture();
        await renderLogSet(setup);

        await next();

        expect(screen.getByText(ASK)).toBeOnTheScreen();
        expect(screen.getByText(REASON)).toBeOnTheScreen();
        expect(screen.getByRole('button', { name: 'Pular' })).toBeOnTheScreen();
        expect(screen.getByRole('button', { name: 'Cancelar' })).toBeOnTheScreen();
        expect(getWorkout(setup.db, setup.workoutId)?.exercises[0]?.skipped).toBe(false);
        expect(mockReplace).not.toHaveBeenCalled();
      });

      it('asks too when only the warm-up was done', async () => {
        const setup = fixture();
        const [warmup] = setsOf(setup.db, setup.workoutId);
        completeSet(setup.db, warmup?.id ?? '', { kind: 'warmup', loadGrams: 25_000, reps: 12 });
        await renderLogSet(setup);

        await next();

        expect(screen.getByText(ASK)).toBeOnTheScreen();
        expect(screen.getByText(REASON)).toBeOnTheScreen();
        expect(mockReplace).not.toHaveBeenCalled();
      });

      it('stays on the exercise on "Cancelar"', async () => {
        const setup = fixture();
        await renderLogSet(setup);
        await next();

        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

        expect(screen.queryByText(ASK)).not.toBeOnTheScreen();
        expect(getWorkout(setup.db, setup.workoutId)?.exercises[0]?.skipped).toBe(false);
        expect(mockReplace).not.toHaveBeenCalled();
        expect(mockBack).not.toHaveBeenCalled();
        expect(screen.getByText('Remada curvada com barra')).toBeOnTheScreen();
      });

      it('skips and opens the next exercise on "Pular", as the menu does', async () => {
        const setup = fixture();
        await renderLogSet(setup);
        await next();

        await fireEvent.press(screen.getByRole('button', { name: 'Pular' }));

        expect(getWorkout(setup.db, setup.workoutId)?.exercises[0]?.skipped).toBe(true);
        expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/1`);
        expect(mockBack).not.toHaveBeenCalled();
        expect(screen.queryByText(ASK)).not.toBeOnTheScreen();
      });

      it('goes straight on when a work set is done', async () => {
        const setup = fixture();
        const [, firstWork] = setsOf(setup.db, setup.workoutId);
        completeSet(setup.db, firstWork?.id ?? '', { kind: 'work', loadGrams: 70_000, reps: 8 });
        await renderLogSet(setup);

        await next();

        expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/1`);
        expect(screen.queryByText(ASK)).not.toBeOnTheScreen();
        expect(getWorkout(setup.db, setup.workoutId)?.exercises[0]?.skipped).toBe(false);
      });

      describe('an exercise with no work set', () => {
        const NO_SET_REASON = 'Nenhuma série foi feita neste exercício.';
        const warmupsOnly = () => fixture({ firstSets: [warmupSet, warmupSet] });

        it('goes straight on once a set is done', async () => {
          const setup = warmupsOnly();
          for (const warmup of setsOf(setup.db, setup.workoutId)) {
            completeSet(setup.db, warmup.id, { kind: 'warmup', loadGrams: 25_000, reps: 12 });
          }
          await renderLogSet(setup);

          await next();

          expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/1`);
          expect(screen.queryByText(ASK)).not.toBeOnTheScreen();
          expect(getWorkout(setup.db, setup.workoutId)?.exercises[0]?.skipped).toBe(false);
        });

        it('asks with the line "Nenhuma série foi feita neste exercício." when nothing is done', async () => {
          const setup = warmupsOnly();
          await renderLogSet(setup);

          await next();

          expect(screen.getByText(ASK)).toBeOnTheScreen();
          expect(screen.getByText(NO_SET_REASON)).toBeOnTheScreen();
          expect(screen.queryByText(REASON)).not.toBeOnTheScreen();
          expect(mockReplace).not.toHaveBeenCalled();
        });

        it('gives the same line on the dialog of the menu, and none once a set is done', async () => {
          const setup = warmupsOnly();
          await renderLogSet(setup);
          await openMenu();
          await fireEvent.press(screen.getByRole('button', { name: 'Pular exercício' }));
          expect(screen.getByText(NO_SET_REASON)).toBeOnTheScreen();
          expect(screen.queryByText(REASON)).not.toBeOnTheScreen();
          await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

          await conclude();
          await openMenu();
          await fireEvent.press(screen.getByRole('button', { name: 'Pular exercício' }));

          expect(screen.getByText(ASK)).toBeOnTheScreen();
          expect(screen.queryByText(NO_SET_REASON)).not.toBeOnTheScreen();
        });

        it('keeps the line about work sets when an exercise that has them did only the warm-up', async () => {
          const setup = fixture();
          const [warmup] = setsOf(setup.db, setup.workoutId);
          completeSet(setup.db, warmup?.id ?? '', { kind: 'warmup', loadGrams: 25_000, reps: 12 });
          await renderLogSet(setup);

          await next();

          expect(screen.getByText(ASK)).toBeOnTheScreen();
          expect(screen.getByText(REASON)).toBeOnTheScreen();
          expect(screen.queryByText(NO_SET_REASON)).not.toBeOnTheScreen();
        });
      });

      it('never asks on "Exercício anterior"', async () => {
        const setup = fixture();
        await renderLogSet(setup, 1);

        await previousExercise();

        expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/0`);
        expect(screen.queryByText('Pular Voador?')).not.toBeOnTheScreen();
      });

      it('keeps the dialog of the pencil without the line when a work set is done', async () => {
        const setup = fixture();
        const [, firstWork] = setsOf(setup.db, setup.workoutId);
        completeSet(setup.db, firstWork?.id ?? '', { kind: 'work', loadGrams: 70_000, reps: 8 });
        await renderLogSet(setup);

        await openMenu();
        await fireEvent.press(screen.getByRole('button', { name: 'Pular exercício' }));

        expect(screen.getByText(ASK)).toBeOnTheScreen();
        expect(screen.queryByText(REASON)).not.toBeOnTheScreen();
      });

      it('gives the reason on the dialog of the menu when no work set is done', async () => {
        const setup = fixture();
        await renderLogSet(setup);

        await openMenu();
        await fireEvent.press(screen.getByRole('button', { name: 'Pular exercício' }));

        expect(screen.getByText(ASK)).toBeOnTheScreen();
        expect(screen.getByText(REASON)).toBeOnTheScreen();
      });
    });

    it('goes back to the previous exercise when the last one is skipped, and to the summary when none is left', async () => {
      const setup = fixture();
      await renderLogSet(setup, 1);

      await skipFromSheet();

      expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/0`);

      await screen.unmount();
      mockReplace.mockClear();
      await renderLogSet(setup, 0);
      await skipFromSheet();

      expect(getWorkout(setup.db, setup.workoutId)?.exercises.map((item) => item.skipped)).toEqual([
        true,
        true,
      ]);
      expect(mockReplace).not.toHaveBeenCalled();
      expect(mockBack).toHaveBeenCalledTimes(1);
    });
  });

  describe('the foot', () => {
    /** Every set of the workout done, but for the sets of the exercise at `leave`. */
    function finishAll({ db, workoutId }: Fixture, leave?: number) {
      getWorkout(db, workoutId)?.exercises.forEach((exercise, index) => {
        if (index === leave) return;
        for (const set of exercise.sets) {
          completeSet(db, set.id, { kind: set.kind, loadGrams: 20_000, reps: 10 });
        }
      });
    }
    const foot = () => within(screen.getByTestId('log-set-foot'));
    const endButton = () => screen.queryByRole('button', { name: 'Encerrar treino' });
    const asked = () => screen.queryByText('Encerrar o treino?');

    it('shows "Concluir série" at the foot, outside the card, and records the set from there', async () => {
      const setup = fixture();
      await renderLogSet(setup);

      expect(foot().getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
      // The card is inside the scroll: it has no button of its own.
      expect(
        within(screen.getByTestId('log-set-scroll')).queryByRole('button', {
          name: 'Concluir série',
        }),
      ).not.toBeOnTheScreen();
      // The foot is outside the scroll, so the card scrolls under it.
      expect(screen.getByTestId('log-set-scroll').props.showsVerticalScrollIndicator).toBe(false);

      await fireEvent.press(foot().getByRole('button', { name: 'Concluir série' }));

      expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).not.toBeNull();
    });

    it('leaves at least 16 between the end of the card and the foot, outside the scrolling content', async () => {
      const setup = fixture();
      await renderLogSet(setup);

      const content = StyleSheet.flatten(
        screen.getByTestId('log-set-scroll').props.contentContainerStyle,
      );
      expect(content.paddingBottom).toBeGreaterThanOrEqual(16);
      expect(within(screen.getByTestId('log-set-scroll')).queryByTestId('log-set-foot')).toBeNull();
      expect(screen.getByTestId('log-set-foot')).toBeOnTheScreen();
    });

    it('disables "Concluir série" at the foot while the card cannot be saved', async () => {
      const setup = fixture({ firstSets: [{ kind: 'work', loadGrams: null, reps: null }] });
      await renderLogSet(setup);
      const button = () => foot().getByRole('button', { name: 'Concluir série' });
      expect(button()).toBeDisabled();

      await stepValue('Aumentar carga');
      await fireEvent.press(button());
      expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).toBeNull();

      await stepValue('Aumentar repetições');
      expect(button()).toBeEnabled();
    });

    it('shows "Salvar correção" while a done set is corrected, and goes back to the set of the turn when it is pressed again', async () => {
      const setup = fixture();
      for (const set of setsOf(setup.db, setup.workoutId)) {
        completeSet(setup.db, set.id, { kind: set.kind, loadGrams: 20_000, reps: 10 });
      }
      await renderLogSet(setup);
      expect(screen.getByText('Séries deste exercício feitas')).toBeOnTheScreen();
      expect(foot().getByRole('button', { name: 'Próximo exercício, Voador' })).toBeOnTheScreen();
      const [first] = setsOf(setup.db, setup.workoutId);
      const plate = () => screen.getByTestId(`plate-bar-item-${first?.id}`);

      await fireEvent.press(plate());
      expect(foot().getByRole('button', { name: 'Salvar correção' })).toBeDisabled();
      expect(screen.queryByText('Séries deste exercício feitas')).not.toBeOnTheScreen();
      await stepValue('Aumentar carga');
      expect(foot().getByRole('button', { name: 'Salvar correção' })).toBeEnabled();

      await fireEvent.press(plate());

      // What was adjusted is dropped, nothing is written, and the card of a done exercise is back.
      expect(screen.getByText('Séries deste exercício feitas')).toBeOnTheScreen();
      expect(foot().getByRole('button', { name: 'Próximo exercício, Voador' })).toBeOnTheScreen();
      expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ loadGrams: 20_000 });
    });

    it('turns the foot into "Próximo exercício" with the name once every set is done, and opens it', async () => {
      const setup = fixture();
      await renderLogSet(setup);
      for (let done = 0; done < 3; done += 1) await conclude();
      expect(screen.queryByRole('button', { name: /^Próximo exercício/ })).not.toBeOnTheScreen();

      await conclude();

      const next = foot().getByRole('button', { name: 'Próximo exercício, Voador' });
      expect(within(next).getByText('Próximo exercício ›')).toBeOnTheScreen();
      expect(within(next).getByText('Voador')).toBeOnTheScreen();
      await fireEvent.press(next);
      // The other exercise takes the place of this screen: the stack does not grow, nothing is asked.
      expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/1`);
      expect(mockPush).not.toHaveBeenCalled();
      expect(screen.queryByText(/^Pular /)).not.toBeOnTheScreen();
    });

    it('points "Próximo exercício" back to an earlier exercise with sets to do when the last one is done', async () => {
      const setup = threeFixture();
      completeExercise(setup, 2);
      await renderLogSet(setup, 2);

      expect(screen.getByText('Séries deste exercício feitas')).toBeOnTheScreen();
      const next = foot().getByRole('button', {
        name: 'Próximo exercício, Remada curvada com barra',
      });
      expect(endButton()).not.toBeOnTheScreen();

      await fireEvent.press(next);
      expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/0`);
    });

    it('passes over skipped and fully done exercises when choosing the next one', async () => {
      const setup = threeFixture();
      completeExercise(setup, 0);
      completeExercise(setup, 1);
      await renderLogSet(setup, 0);
      // The second is done: the third is the next to do.
      expect(
        foot().getByRole('button', { name: 'Próximo exercício, Agachamento livre' }),
      ).toBeOnTheScreen();
      await screen.unmount();

      const skipped = threeFixture();
      completeExercise(skipped, 0);
      const [, voador] = getWorkout(skipped.db, skipped.workoutId)?.exercises ?? [];
      workouts.setExerciseSkipped(skipped.db, voador?.id ?? '', true);
      await renderLogSet(skipped, 0);
      expect(
        foot().getByRole('button', { name: 'Próximo exercício, Agachamento livre' }),
      ).toBeOnTheScreen();
      await fireEvent.press(foot().getByRole('button', { name: /^Próximo exercício/ }));
      expect(mockReplace).toHaveBeenCalledWith(`/workout/${skipped.workoutId}/exercise/2`);
    });

    it('shows "Concluir série" on the last exercise while it has sets to do', async () => {
      await renderLogSet(fixture(), 1);

      expect(foot().getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
      expect(endButton()).not.toBeOnTheScreen();
    });

    it('shows "Concluir série" while a set is pending, on any exercise', async () => {
      const setup = fixture();
      finishAll(setup, 1);

      const first = await renderLogSet(setup, 0);
      expect(endButton()).not.toBeOnTheScreen();
      expect(foot().getByRole('button', { name: 'Próximo exercício, Voador' })).toBeOnTheScreen();
      await first.unmount();

      await renderLogSet(setup, 1);
      expect(endButton()).not.toBeOnTheScreen();
      expect(foot().getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
    });

    it('shows "Encerrar treino" once the whole workout is done or skipped, and asks before ending', async () => {
      const setup = fixture();
      finishAll(setup);

      const first = await renderLogSet(setup, 0);
      expect(foot().getByRole('button', { name: 'Encerrar treino' })).toBeOnTheScreen();
      expect(screen.getByText('Séries deste exercício feitas')).toBeOnTheScreen();
      await first.unmount();
      await renderLogSet(setup, 1);
      expect(foot().getByRole('button', { name: 'Encerrar treino' })).toBeOnTheScreen();
      expect(asked()).not.toBeOnTheScreen();

      await fireEvent.press(foot().getByRole('button', { name: 'Encerrar treino' }));

      expect(asked()).toBeOnTheScreen();
      expect(getWorkout(setup.db, setup.workoutId)?.status).toBe('in_progress');
    });

    it('counts a skipped exercise as done', async () => {
      const setup = fixture();
      finishAll(setup, 1);
      const [voador] = getWorkout(setup.db, setup.workoutId)?.exercises.slice(1) ?? [];
      workouts.setExerciseSkipped(setup.db, voador?.id ?? '', true);

      await renderLogSet(setup, 0);

      expect(foot().getByRole('button', { name: 'Encerrar treino' })).toBeOnTheScreen();
    });

    it('keeps "Encerrar treino" after a done set of a finished workout is removed', async () => {
      const setup = fixture();
      finishAll(setup);
      await renderLogSet(setup, 0);
      expect(endButton()).toBeOnTheScreen();
      const [warmup] = setsOf(setup.db, setup.workoutId);
      await fireEvent.press(screen.getByTestId(`plate-bar-item-${warmup?.id}`));
      expect(endButton()).not.toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: REMOVE_X }));

      expect(setsOf(setup.db, setup.workoutId)).toHaveLength(3);
      expect(endButton()).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Concluir série' })).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Salvar correção' })).not.toBeOnTheScreen();
    });

    it('shows "Concluir série" for one more set of a finished workout, and "Encerrar treino" again after it', async () => {
      const setup = fixture();
      finishAll(setup);
      await renderLogSet(setup, 0);

      // With everything done the card offers one more set, ready to be recorded once asked.
      await fireEvent.press(screen.getByRole('button', { name: 'Mais uma série' }));
      expect(screen.getByText('4ª série')).toBeOnTheScreen();
      expect(setsOf(setup.db, setup.workoutId)).toHaveLength(4);
      expect(endButton()).not.toBeOnTheScreen();
      expect(foot().getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
      await conclude();

      expect(setsOf(setup.db, setup.workoutId)).toHaveLength(5);
      expect(endButton()).toBeOnTheScreen();
    });

    it('asks "Encerrar o treino?" and does nothing on "Cancelar"', async () => {
      const setup = fixture();
      finishAll(setup);
      await renderLogSet(setup, 1);
      expect(asked()).not.toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Encerrar treino' }));

      expect(asked()).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Encerrar' })).toBeOnTheScreen();
      expect(getWorkout(setup.db, setup.workoutId)?.status).toBe('in_progress');

      await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

      expect(asked()).not.toBeOnTheScreen();
      expect(getWorkout(setup.db, setup.workoutId)?.status).toBe('in_progress');
      expect(mockDismissAll).not.toHaveBeenCalled();
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('ends on "Encerrar" and opens the finished workout, once even with two taps', async () => {
      const setup = fixture();
      finishAll(setup);
      await renderLogSet(setup, 1);
      await fireEvent.press(screen.getByRole('button', { name: 'Encerrar treino' }));
      const confirm = screen.getByRole('button', { name: 'Encerrar' });

      await act(async () => {
        await fireEvent.press(confirm);
        await fireEvent.press(confirm);
      });

      expect(getWorkout(setup.db, setup.workoutId)?.status).toBe('completed');
      expect(mockDismissAll).toHaveBeenCalledTimes(1);
      expect(mockPush).toHaveBeenCalledTimes(1);
      expect(mockPush).toHaveBeenCalledWith(`/workout/${setup.workoutId}?offer=place`);
      expect(screen.queryByText('Treino encerrado')).not.toBeOnTheScreen();
    });

    it('shows the number pad in place of the foot, with no "Concluir série", and the action again after OK', async () => {
      await renderLogSet(fixture());

      await press('Repetições, 12, toque para digitar');

      expect(screen.getByRole('button', { name: 'OK' })).toBeOnTheScreen();
      expect(screen.queryByTestId('log-set-foot')).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Concluir série' })).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Pausar treino' })).not.toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'OK' }));

      expect(foot().getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
    });

    it('ignores a tap on the foot for 500 ms after the number pad closes, then takes it', async () => {
      let now = 50_000;
      footTime.mockImplementation(() => now);
      const setup = fixture();
      await renderLogSet(setup);
      await press('Repetições, 12, toque para digitar');
      now += 10_000;

      await fireEvent.press(screen.getByRole('button', { name: 'OK' }));
      // The second tap of a double tap on "OK" lands where the foot is now.
      now += 100;
      await conclude();
      expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).toBeNull();
      now += ACTION_CHANGE_GUARD_MS - 100 - 1;
      await conclude();
      expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).toBeNull();

      now += 1;
      await conclude();
      expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).not.toBeNull();
    });

    it('ignores a tap on the foot for 500 ms after the screen opens, then takes it', async () => {
      let now = 50_000;
      footTime.mockImplementation(() => now);
      const setup = fixture();
      await renderLogSet(setup);

      // The second tap of a double tap on the button that opened this screen.
      now += 100;
      await conclude();
      expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).toBeNull();

      now += ACTION_CHANGE_GUARD_MS - 100;
      await conclude();
      expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).not.toBeNull();
    });

    describe('after a sheet or a question over the foot closes', () => {
      // The bottom button of the sheet or the question is drawn where the foot is: the second tap
      // of a double tap on it lands on the foot.
      async function openPastTheGuard(setup: Fixture) {
        let now = 50_000;
        footTime.mockImplementation(() => now);
        await renderLogSet(setup);
        now += ACTION_CHANGE_GUARD_MS;
        return {
          wait: (ms: number) => {
            now += ms;
          },
        };
      }
      const written = (setup: Fixture) =>
        setsOf(setup.db, setup.workoutId)[0]?.completedAt !== null;

      it('ignores a tap on "Concluir série" 100 ms after "Fechar" of the exercise menu', async () => {
        const setup = fixture();
        const clock = await openPastTheGuard(setup);
        await openMenu();

        await fireEvent.press(screen.getByText('Fechar'));
        clock.wait(100);
        await conclude();
        expect(written(setup)).toBe(false);

        clock.wait(ACTION_CHANGE_GUARD_MS - 100);
        await conclude();
        expect(written(setup)).toBe(true);
      });

      it('ignores a tap on "Concluir série" 100 ms after "Fechar" of the machine settings sheet', async () => {
        const setup = fixture();
        saveMachineSettings(setup.db, {
          exerciseId: exerciseId(setup.db, FIRST_EXERCISE),
          placeId: null,
          settings: [{ name: 'Altura do banco', value: '4' }],
        });
        const clock = await openPastTheGuard(setup);
        await openMenu();
        await fireEvent.press(screen.getByRole('button', { name: SETTINGS }));
        // The sheet is read: the guard that the closing menu started is over by now.
        clock.wait(ACTION_CHANGE_GUARD_MS);

        await fireEvent.press(screen.getByText('Fechar'));
        clock.wait(100);
        await conclude();
        expect(written(setup)).toBe(false);

        clock.wait(ACTION_CHANGE_GUARD_MS - 100);
        await conclude();
        expect(written(setup)).toBe(true);
      });

      it('ignores a tap on "Concluir série" 100 ms after "Salvar" of the machine settings sheet', async () => {
        const setup = fixture();
        const clock = await openPastTheGuard(setup);
        await openMenu();
        await fireEvent.press(screen.getByRole('button', { name: SETTINGS }));
        await fireEvent.changeText(screen.getByLabelText('Valor de Encosto'), '2');
        clock.wait(ACTION_CHANGE_GUARD_MS);

        await fireEvent.press(screen.getByText('Salvar'));
        // The sheet's own buttons ignore a press for a moment after the mode changes.
        clock.wait(ACTION_CHANGE_GUARD_MS);
        await fireEvent.press(screen.getByText('Fechar'));
        clock.wait(100);
        await conclude();
        expect(written(setup)).toBe(false);

        clock.wait(ACTION_CHANGE_GUARD_MS - 100);
        await conclude();
        expect(written(setup)).toBe(true);
      });

      it('ignores a tap on "Concluir série" 100 ms after "Cancelar" of the measure sheet', async () => {
        const setup = fixture();
        const clock = await openPastTheGuard(setup);
        await press('Medida desta série: repetições');

        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        clock.wait(100);
        await conclude();
        expect(written(setup)).toBe(false);

        clock.wait(ACTION_CHANGE_GUARD_MS - 100);
        await conclude();
        expect(written(setup)).toBe(true);
      });

      it('ignores a tap on "Concluir série" 100 ms after "Cancelar" of the load type sheet', async () => {
        const setup = fixture();
        const clock = await openPastTheGuard(setup);
        await press('Tipo de carga: peso total');

        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        clock.wait(100);
        await conclude();
        expect(written(setup)).toBe(false);

        clock.wait(ACTION_CHANGE_GUARD_MS - 100);
        await conclude();
        expect(written(setup)).toBe(true);
      });

      it('ignores a tap on "Concluir série" 100 ms after a choice of the load type sheet', async () => {
        const setup = fixture();
        const clock = await openPastTheGuard(setup);
        await press('Tipo de carga: peso total');

        await fireEvent.press(screen.getByRole('radio', { name: 'Cada lado' }));
        clock.wait(100);
        await conclude();
        expect(written(setup)).toBe(false);

        clock.wait(ACTION_CHANGE_GUARD_MS - 100);
        await conclude();
        expect(written(setup)).toBe(true);
      });

      it('ignores a tap on "Concluir série" 100 ms after "Cancelar" of "Pular ...?"', async () => {
        const setup = fixture();
        const clock = await openPastTheGuard(setup);
        await openMenu();
        await fireEvent.press(screen.getByRole('button', { name: 'Pular exercício' }));

        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        clock.wait(100);
        await conclude();
        expect(written(setup)).toBe(false);

        clock.wait(ACTION_CHANGE_GUARD_MS - 100);
        await conclude();
        expect(written(setup)).toBe(true);
      });

      it('ignores a tap on "Encerrar treino" 100 ms after "Cancelar" of "Encerrar o treino?"', async () => {
        const setup = fixture();
        finishAll(setup);
        const clock = await openPastTheGuard(setup);
        await fireEvent.press(screen.getByRole('button', { name: 'Encerrar treino' }));
        expect(asked()).toBeOnTheScreen();

        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        clock.wait(100);
        await fireEvent.press(screen.getByRole('button', { name: 'Encerrar treino' }));
        expect(asked()).not.toBeOnTheScreen();

        clock.wait(ACTION_CHANGE_GUARD_MS - 100);
        await fireEvent.press(screen.getByRole('button', { name: 'Encerrar treino' }));
        expect(asked()).toBeOnTheScreen();
      });
    });

    it('dims the body while paused and replaces the foot with an active "Continuar treino" button', async () => {
      const setup = fixture();
      await renderLogSet(setup);

      await press('Pausar treino');

      const dimmed = (element: ReturnType<typeof screen.getByTestId>) => {
        for (let node = element.parent; node; node = node.parent) {
          if (node.props.pointerEvents === 'none') return true;
        }
        return false;
      };
      expect(dimmed(screen.getByTestId('exercise-name-row', hidden))).toBe(true);
      expect(screen.queryByRole('button', { name: 'Concluir série', ...hidden })).toBeNull();
      const resume = screen.getByRole('button', { name: 'Continuar treino' });
      expect(dimmed(resume)).toBe(false);
      expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).toBeNull();
    });
  });

  describe('the load type', () => {
    const REMADA = 'Remada curvada com barra';
    const SUBTITLE = 'Como você anota o peso deste exercício.';
    const perSideFixture = (): Fixture => {
      const setup = fixture();
      setExerciseLoadType(setup.db, exerciseId(setup.db, REMADA), 'per_side');
      return setup;
    };
    const defaultType = (db: Db) =>
      db
        .select({ loadType: exercises.loadType })
        .from(exercises)
        .where(eq(exercises.id, exerciseId(db, REMADA)))
        .get()?.loadType;
    const typeButton = (name: string) => screen.getByRole('button', { name });

    it('shows "peso total" under the load of an exercise as registered today', async () => {
      await renderLogSet(fixture());

      expect(typeButton('Tipo de carga: peso total')).toBeOnTheScreen();
      expect(screen.getByText('peso total')).toBeOnTheScreen();
      expect(screen.queryByText('no total', { exact: false })).not.toBeOnTheScreen();
    });

    it('shows "cada lado" and the sum under the load of a per-side exercise, and the sum follows the number once OK keeps it', async () => {
      await renderLogSet(perSideFixture());

      // The first set is the warm-up of 20 kg: the total sum follows the warm-up colour.
      expect(typeButton('Tipo de carga: cada lado, 40 kg no total')).toBeOnTheScreen();
      expect(screen.getByText('40 kg')).toHaveStyle({ color: colors.warmupSet });

      await press('Carga, 20 kg, toque para digitar');
      await press('2');
      await press('5');
      await press('OK');

      expect(screen.getByText('50 kg')).toBeOnTheScreen();
      expect(screen.queryByText('40 kg')).not.toBeOnTheScreen();
      // The sum is on a line of its own under the selector, not beside it.
      expect(
        within(screen.getByTestId('load-type-line')).getByTestId('load-type-sum'),
      ).toBeOnTheScreen();
    });

    it('writes the total in the table under the dumbbells for a set recorded per side', async () => {
      const setup = perSideFixture();
      await renderLogSet(setup);
      await conclude();

      // The warm-up was recorded as 20 kg on each side: the table says 40, the card keeps 20.
      const warmup = setsOf(setup.db, setup.workoutId)[0];
      expect(warmup).toMatchObject({ loadType: 'per_side', loadGrams: 20_000 });
      expect(column(warmup?.id ?? '').getByText('40')).toBeOnTheScreen();
      expect(column(warmup?.id ?? '').queryByText('20')).not.toBeOnTheScreen();
    });

    it('opens "Tipo de carga" from the phrase, with both choices, their lines and the current one checked', async () => {
      await renderLogSet(perSideFixture());

      await press('Tipo de carga: cada lado, 40 kg no total');

      expect(screen.getByText('Tipo de carga')).toBeOnTheScreen();
      expect(screen.getByText(SUBTITLE)).toBeOnTheScreen();
      expect(screen.getByText('o número é a soma: conta uma vez')).toBeOnTheScreen();
      expect(screen.getByText('o número é o peso de um lado: conta em dobro')).toBeOnTheScreen();
      expect(screen.getByRole('radio', { name: 'Cada lado' })).toBeChecked();
      expect(screen.getByRole('radio', { name: 'Peso total' })).not.toBeChecked();
    });

    it('switches a set to do to "Cada lado": the number stays, the sum follows, the next workout comes that way, the done sets stay', async () => {
      const setup = fixture();
      await renderLogSet(setup);
      await conclude();
      // The second set is a work set of 80 kg.
      expect(screen.getByLabelText('Carga, 80 kg, toque para digitar')).toBeOnTheScreen();

      await press('Tipo de carga: peso total');
      await fireEvent.press(screen.getByRole('radio', { name: 'Cada lado' }));

      expect(screen.queryByText('Tipo de carga')).not.toBeOnTheScreen();
      expect(screen.getByLabelText('Carga, 80 kg, toque para digitar')).toBeOnTheScreen();
      expect(typeButton('Tipo de carga: cada lado, 160 kg no total')).toBeOnTheScreen();
      // Only the type of the exercise is written: no number of any set moves.
      expect(defaultType(setup.db)).toBe('per_side');
      const [done, next] = setsOf(setup.db, setup.workoutId);
      expect(done).toMatchObject({ loadType: 'total', loadGrams: 20_000 });
      expect(next).toMatchObject({ plannedLoadGrams: 80_000, completedAt: null });

      await conclude();
      expect(setsOf(setup.db, setup.workoutId)[1]).toMatchObject({
        loadType: 'per_side',
        loadGrams: 80_000,
      });
      expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({
        loadType: 'total',
        loadGrams: 20_000,
      });
    });

    it('switches a per-side set to do to "Peso total": the number stays and the sum goes away', async () => {
      await renderLogSet(perSideFixture());
      expect(typeButton('Tipo de carga: cada lado, 40 kg no total')).toBeOnTheScreen();

      await press('Tipo de carga: cada lado, 40 kg no total');
      await fireEvent.press(screen.getByRole('radio', { name: 'Peso total' }));

      expect(screen.getByLabelText('Carga, 20 kg, toque para digitar')).toBeOnTheScreen();
      expect(typeButton('Tipo de carga: peso total')).toBeOnTheScreen();
      expect(screen.queryByText('no total', { exact: false })).not.toBeOnTheScreen();
    });

    it('switches only a done set under correction, keeping its number, and saves it with "Salvar correção"', async () => {
      const setup = fixture();
      await renderLogSet(setup);
      await conclude();
      await conclude();
      const [, work] = setsOf(setup.db, setup.workoutId);
      await fireEvent.press(screen.getByTestId(`plate-bar-item-${work?.id}`));

      await press('Tipo de carga: peso total');
      // The same sheet, the same words, as in the workout.
      expect(screen.getByText(SUBTITLE)).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('radio', { name: 'Cada lado' }));

      expect(screen.getByLabelText('Carga, 80 kg, toque para digitar')).toBeOnTheScreen();
      expect(typeButton('Tipo de carga: cada lado, 160 kg no total')).toBeOnTheScreen();
      // Nothing is written until the correction is saved, and the exercise keeps its type.
      expect(setsOf(setup.db, setup.workoutId)[1]?.loadType).toBe('total');
      expect(defaultType(setup.db)).toBe('total');

      await fireEvent.press(screen.getByRole('button', { name: 'Salvar correção' }));

      expect(setsOf(setup.db, setup.workoutId)[1]).toMatchObject({
        loadType: 'per_side',
        loadGrams: 80_000,
        reps: 10,
      });
      expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ loadType: 'total' });
      expect(defaultType(setup.db)).toBe('total');
      // The work of the set counts twice once the workout is ended.
      finishWorkout(setup.db, setup.workoutId);
      expect(getWorkoutAnalysis(setup.db, setup.workoutId)?.work).toBe(2 * 80_000 * 10);
    });

    it('has no load type and no sum on the edit screen, and has them again after OK', async () => {
      await renderLogSet(perSideFixture());

      await press('Carga, 20 kg, toque para digitar');

      expect(screen.queryByRole('button', { name: /^Tipo de carga/ })).not.toBeOnTheScreen();
      expect(screen.queryByText('cada lado')).not.toBeOnTheScreen();
      expect(screen.queryByText('40 kg')).not.toBeOnTheScreen();

      await press('OK');
      expect(typeButton('Tipo de carga: cada lado, 40 kg no total')).toBeOnTheScreen();
    });

    it('keeps the phrase inside the scrolling card', async () => {
      await renderLogSet(perSideFixture());

      expect(within(screen.getByTestId('log-set-scroll')).getByText('cada lado')).toBeOnTheScreen();
      expect(
        within(screen.getByTestId('log-set-foot')).queryByText('cada lado'),
      ).not.toBeOnTheScreen();
    });
  });

  describe('the top of the screen', () => {
    it('has the menu button at the right of the name, and under it the group tag before the set count', async () => {
      await renderLogSet(fixture());

      const nameRow = screen.getByTestId('exercise-name-row');
      expect(within(nameRow).getByText('Remada curvada com barra')).toBeOnTheScreen();
      expect(within(nameRow).getByLabelText('Menu do exercício')).toBeOnTheScreen();
      // The name keeps its size and its two lines.
      const name = screen.getByText('Remada curvada com barra');
      expect(name).toHaveStyle({ fontSize: 30, lineHeight: 34 });
      expect(name.props.numberOfLines).toBe(2);

      // One line under the name: the tag first, the count after it; it wraps when it does not fit.
      const line = screen.getByTestId('exercise-subline');
      expect(line).toHaveStyle({ flexDirection: 'row', flexWrap: 'wrap' });
      const [tag, count] = within(line).getAllByText(/Costas|séries/);
      expect(tag).toHaveTextContent('Costas');
      expect(count).toHaveTextContent('4 séries: 1 aquec. + 3 trab.');
      // The count is not in the row of the name any more.
      expect(within(nameRow).queryByText(/séries/)).not.toBeOnTheScreen();
    });

    it('leaves 10 dp more above and below the line of the sets (mockup 185 · option 2)', async () => {
      const setup = fixture();
      await renderLogSet(setup);
      expect(screen.getByTestId('exercise-subline')).toHaveStyle({ marginTop: 10 });
      expect(screen.getByTestId('log-set-bar')).toHaveStyle({ marginTop: 18 });

      // A done set keeps the same spacing: its X sits on its plate, not under the card (mockup 242).
      await conclude();
      const [warmup] = setsOf(setup.db, setup.workoutId);
      await fireEvent.press(screen.getByTestId(`plate-bar-item-${warmup?.id}`));
      expect(screen.getByRole('button', { name: REMOVE_X })).toBeOnTheScreen();
      expect(screen.getByTestId('exercise-subline')).toHaveStyle({ marginTop: 10 });
      expect(screen.getByTestId('log-set-bar')).toHaveStyle({ marginTop: 18 });
    });

    it('keeps "Resumo do treino" and the pause at the top, with no row of arrows above the name', async () => {
      await renderLogSet(fixture());

      expect(screen.getByRole('button', { name: 'Resumo do treino' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Pausar treino' })).toBeOnTheScreen();
      expect(screen.queryByText(/^Exercício \d+ de \d+$/)).not.toBeOnTheScreen();
      expect(screen.queryByLabelText(/^Ir para o /)).not.toBeOnTheScreen();
    });
  });

  describe('previous and next exercise in the menu', () => {
    const previousItem = () => screen.queryByRole('button', { name: 'Exercício anterior' });
    const nextItem = () => screen.queryByRole('button', { name: 'Próximo exercício' });

    it('puts them after "Pular exercício", in yellow, each with the name of its exercise', async () => {
      const setup = threeFixture();
      completeExercise(setup, 1);
      await renderLogSet(setup, 1);
      await openMenu();

      const rows = within(screen.getByTestId('option-list')).getAllByRole('button');
      const labels = rows.map(
        (row) =>
          (row.props.accessibilityLabel as string | undefined) ??
          within(row).getAllByText(/./)[0]?.props.children,
      );
      expect(labels.slice(-3)).toEqual([
        'Pular exercício',
        'Exercício anterior',
        'Próximo exercício',
      ]);
      // Each reads its label and the name of the exercise it goes to.
      expect(previousItem()).toHaveProp('accessibilityHint', 'Remada curvada com barra');
      expect(nextItem()).toHaveProp('accessibilityHint', 'Agachamento livre');
      expect(screen.getByText('Remada curvada com barra', { ...hidden })).toBeOnTheScreen();
      // Yellow: the label, the icon and the tile behind it.
      expect(screen.getByText('Próximo exercício')).toHaveStyle({ color: colors.accent });
      expect(screen.getByText('Exercício anterior')).toHaveStyle({ color: colors.accent });
      expect(screen.getByTestId('option-icon-chevron-right', hidden).props.stroke).toBe(
        colors.accent,
      );
      expect(screen.getByTestId('option-icon-back', hidden).props.stroke).toBe(colors.accent);
      expect(screen.getByText('Pular exercício')).toHaveStyle({ color: colors.text });
    });

    it('goes to the right exercise from each, and offers each only with an exercise on that side', async () => {
      const setup = threeFixture();
      completeExercise(setup, 1);
      await renderLogSet(setup, 1);

      await nextExercise();
      expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/2`);
      await previousExercise();
      expect(mockReplace).toHaveBeenLastCalledWith(`/workout/${setup.workoutId}/exercise/0`);
      expect(mockPush).not.toHaveBeenCalled();
      await screen.unmount();

      await renderLogSet(setup, 0);
      await openMenu();
      expect(previousItem()).not.toBeOnTheScreen();
      expect(nextItem()).toHaveProp('accessibilityHint', 'Voador');
      await screen.unmount();

      await renderLogSet(setup, 2);
      await openMenu();
      expect(previousItem()).toHaveProp('accessibilityHint', 'Voador');
      expect(nextItem()).not.toBeOnTheScreen();
    });

    it('closes the menu when it goes to another exercise', async () => {
      const setup = threeFixture();
      completeExercise(setup, 1);
      await renderLogSet(setup, 1);

      await previousExercise();

      expect(previousItem()).not.toBeOnTheScreen();
    });

    it('names the exercises by the new order after they were reordered', async () => {
      const setup = fixture();
      const [remada, voador] = getWorkout(setup.db, setup.workoutId)?.exercises ?? [];
      if (!remada || !voador) throw new Error('two exercises expected');
      applyWorkoutEdits(setup.db, setup.workoutId, [
        { workoutExerciseId: voador.id, exerciseId: voador.exerciseId },
        { workoutExerciseId: remada.id, exerciseId: remada.exerciseId },
      ]);
      await renderLogSet(setup);
      await openMenu();

      expect(previousItem()).not.toBeOnTheScreen();
      expect(nextItem()).toHaveProp('accessibilityHint', 'Remada curvada com barra');

      await screen.unmount();
      await renderLogSet(setup, 1);
      await openMenu();
      expect(nextItem()).not.toBeOnTheScreen();
      expect(previousItem()).toHaveProp('accessibilityHint', 'Voador');
    });

    it('passes over skipped exercises', async () => {
      const setup = threeFixture();
      const [, voador] = getWorkout(setup.db, setup.workoutId)?.exercises ?? [];
      workouts.setExerciseSkipped(setup.db, voador?.id ?? '', true);
      await renderLogSet(setup, 0);
      await openMenu();

      expect(nextItem()).toHaveProp('accessibilityHint', 'Agachamento livre');
      await fireEvent.press(nextItem() as never);
      // The exercise is not done: the question comes first, as for any "Próximo exercício".
      await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
      await screen.unmount();
      await renderLogSet(setup, 2);
      await openMenu();
      expect(previousItem()).toHaveProp('accessibilityHint', 'Remada curvada com barra');
      // Two renders of the screen: 4,5 s alone, and once past 5 s with the emulator running (H5).
    }, 15_000);

    it('asks before leaving an exercise with no work set done, and leaves with it done', async () => {
      const setup = threeFixture();
      await renderLogSet(setup, 0);

      await nextExercise();

      expect(screen.getByText('Pular Remada curvada com barra?')).toBeOnTheScreen();
      expect(mockReplace).not.toHaveBeenCalled();
      await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
      await screen.unmount();

      completeExercise(setup, 0);
      await renderLogSet(setup, 0);
      await nextExercise();
      expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/1`);
    });

    it('never asks on "Exercício anterior"', async () => {
      const setup = threeFixture();
      await renderLogSet(setup, 1);

      await previousExercise();

      expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/0`);
      expect(screen.queryByText(/^Pular /)).not.toBeOnTheScreen();
    });

    it('has them in an ended workout opened to be corrected, after the items it has', async () => {
      const setup = threeFixture();
      completeExercise(setup, 0);
      completeExercise(setup, 1);
      completeExercise(setup, 2);
      finishWorkout(setup.db, setup.workoutId);
      await renderLogSet(setup, 1);
      await openMenu();

      expect(screen.getByRole('button', { name: SETTINGS })).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Pular exercício' })).not.toBeOnTheScreen();
      expect(previousItem()).toHaveProp('accessibilityHint', 'Remada curvada com barra');
      expect(nextItem()).toHaveProp('accessibilityHint', 'Agachamento livre');
      await fireEvent.press(nextItem() as never);
      expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/2`);
    });
  });

  it('goes back when the position does not exist', async () => {
    const setup = fixture();
    await renderLogSet(setup, 9);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('goes back when the workout does not exist', async () => {
    await renderLogSet({ db: seededDb(), workoutId: 'missing' });
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  describe('in an ended workout', () => {
    const DONE_AT = new Date(2026, 10, 30, 18, 30).getTime();

    /** The first two sets done (25 × 12 and 72,5 × 10), then the workout ended. */
    function endedFixture(afterEarlier = false): Fixture {
      const setup = fixture({ afterEarlier });
      const [warmup, work1] = setsOf(setup.db, setup.workoutId);
      completeSet(
        setup.db,
        warmup?.id ?? '',
        { kind: 'warmup', loadGrams: 25_000, reps: 12 },
        DONE_AT,
      );
      completeSet(
        setup.db,
        work1?.id ?? '',
        { kind: 'work', loadGrams: 72_500, reps: 10 },
        DONE_AT + 60_000,
      );
      return setup;
    }

    it('shows no pause, swap or skip in an ended workout', async () => {
      const setup = endedFixture(true);
      const running = await renderLogSet(setup);
      expect(screen.getByLabelText(/^Carga, /)).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Pausar treino' })).toBeOnTheScreen();
      await running.unmount();
      finishWorkout(setup.db, setup.workoutId);

      await renderLogSet(setup);

      expect(screen.getByRole('button', { name: 'Voltar' })).toBeOnTheScreen();
      expect(screen.getByText('Ficha A')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Resumo do treino' })).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Pausar treino' })).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Trocar exercício' })).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Pular' })).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Editar exercício' })).not.toBeOnTheScreen();
      // The values are there while correcting too.
      expect(screen.getByLabelText(/^Carga, /)).toBeOnTheScreen();
      await openMenu();
      expect(screen.getByRole('button', { name: 'Próximo exercício' })).toBeOnTheScreen();
      await fireEvent.press(screen.getByText('Fechar'));
      expect(screen.getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
      expect(mockBack).toHaveBeenCalledTimes(1);
    });

    it('heads the column of an ended workout of another day with its date once the comparison is on', async () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db, {
        variations: [{ exercises: [exerciseDraft(db, 'Voador', [workSet])] }],
      });
      let ended = '';
      for (const day of [10, 24]) {
        const startedAt = new Date(2026, 10, day, 18).getTime();
        ended = startTestWorkout(db, { routineId, now: startedAt });
        const [set] = setsOf(db, ended);
        completeSet(
          db,
          set?.id ?? '',
          { kind: 'work', loadGrams: 30_000, reps: 12 },
          startedAt + 60_000,
        );
        finishWorkout(db, ended);
      }
      await renderLogSet({ db, workoutId: ended });

      await showComparison();

      const [set] = setsOf(db, ended);
      expect(column(set?.id ?? '').getByText('10/11')).toBeOnTheScreen();
      expect(column(set?.id ?? '').getByText('24/11')).toBeOnTheScreen();
      expect(screen.queryByText('hoje')).not.toBeOnTheScreen();
    });

    it('never asks on "Próximo exercício" in an ended workout opened to be corrected', async () => {
      const setup = fixture();
      const voador = getWorkout(setup.db, setup.workoutId)?.exercises[1]?.sets[0];
      completeSet(setup.db, voador?.id ?? '', { kind: 'work', loadGrams: 30_000, reps: 12 });
      finishWorkout(setup.db, setup.workoutId);

      await renderLogSet(setup, 0);
      await nextExercise();

      expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/1`);
      expect(screen.queryByText('Pular Remada curvada com barra?')).not.toBeOnTheScreen();
      expect(
        screen.queryByText('Nenhuma série de trabalho foi feita neste exercício.'),
      ).not.toBeOnTheScreen();
      expect(getWorkout(setup.db, setup.workoutId)?.exercises[0]?.skipped).toBe(false);
    });

    it('never offers "Encerrar treino": "Próximo exercício" to the next one with a set to do, else "Voltar"', async () => {
      const setup = threeFixture();
      completeExercise(setup, 1);
      completeExercise(setup, 2);
      finishWorkout(setup.db, setup.workoutId);
      const endButton = () => screen.queryByRole('button', { name: 'Encerrar treino' });

      // The first exercise was left undone: the last one points back to it.
      await renderLogSet(setup, 2);
      const foot = within(screen.getByTestId('log-set-foot'));
      expect(endButton()).not.toBeOnTheScreen();
      await fireEvent.press(
        foot.getByRole('button', { name: 'Próximo exercício, Remada curvada com barra' }),
      );
      expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/0`);
      await screen.unmount();

      // Everything done: no exercise to go to, and the foot goes back.
      const done = threeFixture();
      completeExercise(done, 0);
      completeExercise(done, 1);
      completeExercise(done, 2);
      finishWorkout(done.db, done.workoutId);
      await renderLogSet(done, 2);
      expect(endButton()).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: /^Próximo exercício/ })).not.toBeOnTheScreen();
      await fireEvent.press(
        within(screen.getByTestId('log-set-foot')).getByRole('button', { name: 'Voltar' }),
      );
      expect(mockBack).toHaveBeenCalledTimes(1);
    });

    it('does not move the exercise the workout continues from', async () => {
      const setup = endedFixture();
      finishWorkout(setup.db, setup.workoutId);

      await renderLogSet(setup, 1);

      expect(screen.getByText('Voador')).toBeOnTheScreen();
      expect(getWorkout(setup.db, setup.workoutId)?.currentPosition).toBe(0);
    });

    it('corrects a set of an ended workout without changing its start, end or duration', async () => {
      const setup = endedFixture();
      finishWorkout(setup.db, setup.workoutId);
      const before = getWorkout(setup.db, setup.workoutId);
      const [warmup] = setsOf(setup.db, setup.workoutId);
      await renderLogSet(setup);

      await fireEvent.press(screen.getByTestId(`plate-bar-item-${warmup?.id}`));
      await stepValue('Aumentar carga');
      await fireEvent.press(screen.getByRole('button', { name: 'Salvar correção' }));

      const after = getWorkout(setup.db, setup.workoutId);
      expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({
        loadGrams: 27_500,
        reps: 12,
        completedAt: DONE_AT,
      });
      expect(after).toMatchObject({
        status: 'incomplete',
        startedAt: before?.startedAt,
        endedAt: before?.endedAt,
        elapsedMs: before?.elapsedMs,
      });
    });

    it('completes a set left pending in an ended workout, stamped with the workout end', async () => {
      const setup = endedFixture();
      finishWorkout(setup.db, setup.workoutId);
      const before = getWorkout(setup.db, setup.workoutId);
      await renderLogSet(setup);

      await conclude();

      const [, , third] = setsOf(setup.db, setup.workoutId);
      expect(third?.completedAt).toBe(before?.endedAt);
      expect(third?.completedAt).toBe(DONE_AT + 60_000);
      expect(getWorkout(setup.db, setup.workoutId)).toMatchObject({
        startedAt: before?.startedAt,
        endedAt: before?.endedAt,
        elapsedMs: before?.elapsedMs,
      });
    });

    it('goes back once, not twice, when the workout is ended with nothing done', async () => {
      const setup = fixture();
      await renderLogSet(setup);

      await act(async () => {
        finishWorkout(setup.db, setup.workoutId);
        notifyWorkoutsChanged();
      });

      // The top bar closes the screens after ending; the screen does not also go back.
      expect(mockBack).not.toHaveBeenCalled();
    });
  });
});

describe('LogSetScreen: removing a set by holding its plate', () => {
  const holdPlate = (setId: string | undefined) =>
    fireEvent(screen.getByTestId(`plate-bar-item-${setId}`), 'longPress');
  const hint = () =>
    screen.queryByText('Toque no X para remover a série · toque fora para cancelar');
  const anyX = () => screen.queryByLabelText(/^Remover (aquec|trab)\./);
  // The measure of a held plate answers, as in the window; the X is not offered before it does.
  let measure: jest.SpyInstance;
  beforeEach(() => {
    measure = answerMeasureInWindow({ x: 120, y: 340, width: 50, height: 34 });
  });
  afterEach(() => measure.mockRestore());

  it('shows the X after a long press on a pending set, and removes the set on the X', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    const [, , , third] = setsOf(setup.db, setup.workoutId);
    expect(anyX()).not.toBeOnTheScreen();

    await holdPlate(third?.id);

    expect(hint()).toBeOnTheScreen();
    // Nothing is removed by the long press itself.
    expect(setsOf(setup.db, setup.workoutId)).toHaveLength(4);
    await fireEvent.press(screen.getByRole('button', { name: 'Remover Trab. 3' }));

    const sets = setsOf(setup.db, setup.workoutId);
    expect(sets).toHaveLength(3);
    expect(sets.map((set) => set.id)).not.toContain(third?.id);
    expect(screen.getByText('3 séries: 1 aquec. + 2 trab.')).toBeOnTheScreen();
    expect(hint()).not.toBeOnTheScreen();
    expect(anyX()).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Cancelar remoção' })).not.toBeOnTheScreen();
  });

  it('places the X at the corner of the plate once the plate is measured', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    const [, , , third] = setsOf(setup.db, setup.workoutId);

    await holdPlate(third?.id);

    const x = screen.getByRole('button', { name: 'Remover Trab. 3' });
    expect(StyleSheet.flatten(x.props.style)).toMatchObject({ left: 156, top: 328 });
  });

  it('offers no X while the plate is not measured, and a press outside cancels', async () => {
    const pending = deferMeasureInWindow();
    const setup = fixture();
    await renderLogSet(setup);
    const [, , , third] = setsOf(setup.db, setup.workoutId);

    await holdPlate(third?.id);

    expect(hint()).toBeOnTheScreen();
    expect(anyX()).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar remoção' }));
    expect(setsOf(setup.db, setup.workoutId)).toHaveLength(4);
    expect(hint()).not.toBeOnTheScreen();
    expect(pending.asked()).toBe(1);
  });

  it('places the X for the plate held last when the measure of an earlier one answers late', async () => {
    const pending = deferMeasureInWindow();
    const setup = fixture();
    await renderLogSet(setup);
    const [, , second, third] = setsOf(setup.db, setup.workoutId);
    await holdPlate(second?.id);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar remoção' }));
    await holdPlate(third?.id);
    expect(pending.asked()).toBe(2);

    // The first plate's answer arrives after the second one is held: it places nothing.
    await act(async () => pending.answer(0, { x: 10, y: 20, width: 50, height: 34 }));
    expect(anyX()).not.toBeOnTheScreen();

    await act(async () => pending.answer(1, { x: 120, y: 340, width: 50, height: 34 }));
    expect(screen.queryByRole('button', { name: 'Remover Trab. 2' })).not.toBeOnTheScreen();
    const x = screen.getByRole('button', { name: 'Remover Trab. 3' });
    expect(StyleSheet.flatten(x.props.style)).toMatchObject({ left: 156, top: 328 });
    await fireEvent.press(x);

    const ids = setsOf(setup.db, setup.workoutId).map((set) => set.id);
    expect(ids).toContain(second?.id);
    expect(ids).not.toContain(third?.id);
    expect(ids).toHaveLength(3);
  });

  it('does not bring the X back when the measure answers after the plate was let go', async () => {
    const pending = deferMeasureInWindow();
    const setup = fixture();
    await renderLogSet(setup);
    const [, , , third] = setsOf(setup.db, setup.workoutId);
    await holdPlate(third?.id);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar remoção' }));

    await act(async () => pending.answer(0, { x: 120, y: 340, width: 50, height: 34 }));

    expect(anyX()).not.toBeOnTheScreen();
    expect(hint()).not.toBeOnTheScreen();
    expect(setsOf(setup.db, setup.workoutId)).toHaveLength(4);
  });

  it('removes a done set the same way: it leaves the workout, with what was recorded', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    await conclude();
    const [warmup] = setsOf(setup.db, setup.workoutId);
    expect(warmup?.completedAt).not.toBeNull();

    await holdPlate(warmup?.id);
    await fireEvent.press(screen.getByRole('button', { name: 'Remover Aquec. 1' }));

    const sets = setsOf(setup.db, setup.workoutId);
    expect(sets.map((set) => set.id)).not.toContain(warmup?.id);
    expect(sets).toHaveLength(3);
    expect(sets.some((set) => set.completedAt !== null)).toBe(false);
    expect(screen.getByText('3 séries: 3 trab.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
  });

  it('cancels on a press anywhere else, and the set stays', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    const [, , , third] = setsOf(setup.db, setup.workoutId);
    await holdPlate(third?.id);
    expect(hint()).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar remoção' }));

    expect(setsOf(setup.db, setup.workoutId)).toHaveLength(4);
    expect(hint()).not.toBeOnTheScreen();
    expect(anyX()).not.toBeOnTheScreen();
    // The tables are back.
    expect(screen.getByTestId('plate-bar-item-' + third?.id)).toBeOnTheScreen();
  });

  it('shows no X on the only set of an exercise', async () => {
    const setup = fixture();
    await renderLogSet(setup, 1);
    const [only] = setsOf(setup.db, setup.workoutId, 1);

    await holdPlate(only?.id);

    expect(anyX()).not.toBeOnTheScreen();
    expect(hint()).not.toBeOnTheScreen();
    expect(setsOf(setup.db, setup.workoutId, 1)).toHaveLength(1);
  });

  it('removes a set from the accessibility action of its plate', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    const [, , second] = setsOf(setup.db, setup.workoutId);

    await fireEvent(screen.getByTestId(`plate-bar-item-${second?.id}`), 'accessibilityAction', {
      nativeEvent: { actionName: 'remove' },
    });

    // Straight away: no X, no question.
    expect(setsOf(setup.db, setup.workoutId).map((set) => set.id)).not.toContain(second?.id);
    expect(hint()).not.toBeOnTheScreen();
  });

  it('offers the accessibility action on no plate of the only set of an exercise', async () => {
    const setup = fixture();
    await renderLogSet(setup, 1);
    const [only] = setsOf(setup.db, setup.workoutId, 1);
    const plate = screen.getByTestId(`plate-bar-item-${only?.id}`);
    expect(plate.props.accessibilityActions).toBeUndefined();

    await fireEvent(plate, 'accessibilityAction', { nativeEvent: { actionName: 'remove' } });

    expect(setsOf(setup.db, setup.workoutId, 1)).toHaveLength(1);
  });

  it('goes back to the set of the turn when the set under correction is removed by its X', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    await conclude();
    const [warmup, work1] = setsOf(setup.db, setup.workoutId);
    await fireEvent.press(screen.getByTestId(`plate-bar-item-${warmup?.id}`));
    expect(screen.getByRole('button', { name: 'Salvar correção' })).toBeOnTheScreen();

    await holdPlate(warmup?.id);
    await fireEvent.press(screen.getByRole('button', { name: 'Remover Aquec. 1' }));

    expect(setsOf(setup.db, setup.workoutId).map((set) => set.id)).not.toContain(warmup?.id);
    expect(screen.queryByRole('button', { name: 'Salvar correção' })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Trabalho' })).toBeChecked();
    expect(screen.getByTestId(`plate-bar-item-${work1?.id}`)).toBeOnTheScreen();
  });

  it('removes a set of an ended workout without changing its times', async () => {
    const setup = fixture();
    const [warmup, work1] = setsOf(setup.db, setup.workoutId);
    const at = new Date(2026, 10, 30, 18, 30).getTime();
    completeSet(setup.db, warmup?.id ?? '', { kind: 'warmup', loadGrams: 25_000, reps: 12 }, at);
    completeSet(
      setup.db,
      work1?.id ?? '',
      { kind: 'work', loadGrams: 72_500, reps: 10 },
      at + 60_000,
    );
    finishWorkout(setup.db, setup.workoutId);
    const before = getWorkout(setup.db, setup.workoutId);
    await renderLogSet(setup);

    await holdPlate(work1?.id);
    await fireEvent.press(screen.getByRole('button', { name: 'Remover Trab. 1' }));

    const after = getWorkout(setup.db, setup.workoutId);
    expect(after?.exercises[0]?.sets.map((set) => set.id)).not.toContain(work1?.id);
    expect(after).toMatchObject({ endedAt: before?.endedAt, elapsedMs: before?.elapsedMs });
  });
});

describe('LogSetScreen: sets measured by time', () => {
  const NOW = new Date(2026, 11, 1, 18, 42).getTime();
  const plank: SetDraft = { kind: 'work', loadGrams: 5_000, reps: null, seconds: 45 };

  beforeEach(() => jest.useFakeTimers({ now: NOW }));
  afterEach(() => jest.useRealTimers());

  /**
   * Two timed exercises sets of 5 kg and 45 s planned on the first exercise, "Voador" by
   * repetitions on the second. With `lastTime`, the first was done on 26/11 as 0 kg for 50 s, then 55 s.
   */
  function timedFixture(opts: { sets?: SetDraft[]; lastTime?: boolean } = {}): Fixture {
    const db = seededDb();
    const first = exerciseDraft(db, 'Abdominal infra', opts.sets ?? [plank, plank]);
    db.update(exercises).set({ measure: 'time' }).where(eq(exercises.id, first.exerciseId)).run();
    const routineId = saveTestRoutine(db, {
      variations: [
        { exercises: [{ ...first, measure: 'time' }, exerciseDraft(db, 'Voador', [workSet])] },
      ],
    });
    if (opts.lastTime) {
      const startedAt = new Date(2026, 10, 26, 18).getTime();
      const earlier = startTestWorkout(db, { routineId, now: startedAt });
      setsOf(db, earlier).forEach((set, index) =>
        completeSet(
          db,
          set.id,
          { kind: set.kind, measure: 'time', loadGrams: 0, seconds: 50 + index * 5 },
          startedAt + (index + 1) * 60_000,
        ),
      );
      finishWorkout(db, earlier);
    }
    return { db, workoutId: startTestWorkout(db, { routineId }) };
  }

  const elapse = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

  it('writes the time total on the card of a done plank', async () => {
    const setup = timedFixture({ sets: [plank, plank, plank] });
    setsOf(setup.db, setup.workoutId).forEach((set, index) =>
      completeSet(setup.db, set.id, {
        kind: set.kind,
        measure: 'time',
        loadGrams: 0,
        seconds: [50, 45, 40][index] ?? 1,
      }),
    );

    await renderLogSet(setup);

    expect(screen.getByText('Séries deste exercício feitas')).toBeOnTheScreen();
    expect(screen.getByText('3 de 3 séries · tempo total 2:15')).toBeOnTheScreen();
  });
  // The stopwatch is driven from the foot of the screen.
  const startStopwatch = () =>
    fireEvent.press(screen.getByRole('button', { name: 'Iniciar cronômetro' }));
  const stopStopwatch = () => fireEvent.press(screen.getByRole('button', { name: 'Parar' }));
  const type = async (...keys: string[]) => {
    for (const key of keys) await press(key);
  };
  const unitSelector = (unit: 'tempo' | 'repetições') =>
    screen.queryByLabelText(`Medida desta série: ${unit}`);
  const loadField = (kg: string) => screen.queryByLabelText(`Carga, ${kg} kg, toque para digitar`);

  /** The time of the set of the turn marked by typing it from the start of the card. */
  async function markByTyping(...keys: string[]) {
    await fireEvent.press(screen.getByRole('button', { name: 'digitar o tempo' }));
    await type(...keys);
    await press('OK');
  }

  it('opens a timed set on the stopwatch only: no load, no "Concluir série", no hints', async () => {
    await renderLogSet(timedFixture({ lastTime: true }));

    expect(screen.getByText('0:00')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('log-set-foot')).getByRole('button', {
        name: 'Iniciar cronômetro',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'digitar o tempo' })).toBeOnTheScreen();
    expect(unitSelector('tempo')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Concluir série' })).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Carga,/)).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Aumentar tempo')).not.toBeOnTheScreen();
    expect(screen.queryByText(/última vez/)).not.toBeOnTheScreen();
    // The rest of the screen is the one of today.
    expect(screen.getByTestId('plate-bar')).toBeOnTheScreen();
    expect(screen.getByLabelText('Menu do exercício')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Trabalho' })).toBeChecked();
  });

  it('keeps the phrase out of the stopwatch steps of a timed exercise, and shows it once the time is marked', async () => {
    const setup = timedFixture();
    setExerciseLoadType(setup.db, exerciseId(setup.db, 'Abdominal infra'), 'per_side');
    await renderLogSet(setup);

    expect(screen.queryByText('cada lado')).not.toBeOnTheScreen();
    await startStopwatch();
    expect(screen.queryByText('cada lado')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Parar' }));
    // The card of the load is new: its line waits for its measures before it is shown.

    expect(
      screen.getByRole('button', { name: 'Tipo de carga: cada lado, 10 kg no total' }),
    ).toBeOnTheScreen();
  });

  it('starts and stops the stopwatch from the foot, then concludes the set from it', async () => {
    const setup = timedFixture();
    await renderLogSet(setup);

    await startStopwatch();
    // Only the time on the card, and "Parar" at the foot: no selector, no way to type, no load, no
    // way to conclude.
    expect(screen.getByText('0:00')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('log-set-foot')).getByRole('button', { name: 'Parar' }),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('log-set-scroll')).queryByRole('button', { name: 'Parar' }),
    ).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Iniciar cronômetro' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'digitar o tempo' })).not.toBeOnTheScreen();
    expect(unitSelector('tempo')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Concluir série' })).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Carga,/)).not.toBeOnTheScreen();

    // The time on screen goes on by itself, from the clock.
    await elapse(3_000);
    expect(screen.getByText('0:03')).toBeOnTheScreen();
    await elapse(29_000);
    expect(screen.getByText('0:32')).toBeOnTheScreen();

    await stopStopwatch();

    expect(screen.getByLabelText('Tempo, 32 s, toque para digitar')).toBeOnTheScreen();
    expect(loadField('5')).toBeOnTheScreen();
    expect(unitSelector('tempo')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Parar' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Iniciar cronômetro' })).not.toBeOnTheScreen();
    expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).toBeNull();

    await conclude();
    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({
      measure: 'time',
      seconds: 32,
      reps: null,
      loadGrams: 5_000,
    });
    // The next set opens at the stopwatch again.
    expect(screen.getByText('0:00')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Iniciar cronômetro' })).toBeOnTheScreen();
  });

  it('ignores the tap on the time for 500 ms after "Parar", then opens its edit screen', async () => {
    let now = 10_000;
    clock.mockImplementation(() => now);
    await renderLogSet(timedFixture());
    await startStopwatch();
    await elapse(30_000);

    await stopStopwatch();
    // The second tap of a double tap lands where "Parar" was: the card is on the time now.
    await press('Tempo, 30 s, toque para digitar');
    expect(screen.queryByRole('button', { name: 'OK' })).not.toBeOnTheScreen();

    now += 499;
    await press('Tempo, 30 s, toque para digitar');
    expect(screen.queryByRole('button', { name: 'OK' })).not.toBeOnTheScreen();

    now += 1;
    await press('Tempo, 30 s, toque para digitar');
    expect(screen.getByRole('button', { name: 'OK' })).toBeOnTheScreen();
    // The step buttons of that screen step the time by 5 seconds, and OK keeps it.
    expect(screen.getByText('− 5 s')).toBeOnTheScreen();
    await press('Aumentar tempo');
    await press('OK');
    expect(screen.getByLabelText('Tempo, 35 s, toque para digitar')).toBeOnTheScreen();
  });

  it('ignores a second tap on "Parar" that lands on "Concluir série"', async () => {
    let now = 50_000;
    footTime.mockImplementation(() => now);
    const setup = timedFixture();
    await renderLogSet(setup);
    // Past the guard of the screen just opened.
    now += ACTION_CHANGE_GUARD_MS;
    await startStopwatch();
    await elapse(30_000);
    now += 1_000;
    await stopStopwatch();

    // The second tap of the double tap lands where "Parar" was, 100 ms later.
    now += 100;
    await conclude();
    expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).toBeNull();
    expect(screen.getByLabelText('Tempo, 30 s, toque para digitar')).toBeOnTheScreen();

    now += ACTION_CHANGE_GUARD_MS;
    await conclude();
    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ measure: 'time', seconds: 30 });
  });

  it('keeps counting by the clock when the screen draws late', async () => {
    await renderLogSet(timedFixture());
    await startStopwatch();

    // A locked phone: the draws stop and the clock goes on; the next draw reads it.
    await elapse(95_000);
    expect(screen.getByText('1:35')).toBeOnTheScreen();
  });

  it('types the time from "digitar o tempo", starting from the last time, and confirms with OK', async () => {
    const setup = timedFixture({ lastTime: true });
    await renderLogSet(setup);

    await fireEvent.press(screen.getByRole('button', { name: 'digitar o tempo' }));

    // The edit screen of the time: the clock with "min", and no way to change the measure.
    expect(typed()).toHaveTextContent('0:50');
    expect(screen.getByText('min')).toBeOnTheScreen();
    expect(unitSelector('tempo')).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Carga,/)).not.toBeOnTheScreen();
    expect(screen.queryByText('Carga')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Concluir série' })).not.toBeOnTheScreen();
    expect(screen.queryByText(/última vez/)).not.toBeOnTheScreen();
    expect(screen.queryByTestId('plate-bar')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Próximo/ })).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Vírgula')).not.toBeOnTheScreen();

    // The first digit replaces the number; the buttons of the field act on the typed number.
    await type('4', '0');
    expect(typed()).toHaveTextContent('0:40');
    await press('Aumentar tempo');
    expect(typed()).toHaveTextContent('0:45');
    await press('Diminuir tempo');
    await press('OK');

    expect(
      screen.getByLabelText(
        'Tempo, 40 s, 10 segundos a menos que na última vez, toque para digitar',
      ),
    ).toBeOnTheScreen();
    expect(loadField('0')).toBeOnTheScreen();
    expect(screen.queryByLabelText('OK')).not.toBeOnTheScreen();
    expect(screen.getByText('Abdominal infra')).toBeOnTheScreen();
    expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).toBeNull();
    await conclude();
    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ measure: 'time', seconds: 40 });
  });

  it('opens "digitar o tempo" with the planned time, or empty when there is none', async () => {
    await renderLogSet(timedFixture());
    await fireEvent.press(screen.getByRole('button', { name: 'digitar o tempo' }));
    expect(screen.getByText('0:45')).toBeOnTheScreen();
    await press('Apagar');
    await press('Apagar');
    expect(screen.getByRole('button', { name: 'OK' })).toBeDisabled();
  });

  it('opens "digitar o tempo" empty when neither the plan nor the last time has a time', async () => {
    const none: SetDraft = { kind: 'work', loadGrams: null, reps: null, seconds: null };
    await renderLogSet(timedFixture({ sets: [none] }));
    await fireEvent.press(screen.getByRole('button', { name: 'digitar o tempo' }));
    expect(screen.getByRole('button', { name: 'OK' })).toBeDisabled();
    expect(screen.queryByText('0:45')).not.toBeOnTheScreen();
  });

  it('types the time like a clock, filling from the right, and shows seconds above 59 folded in', async () => {
    const setup = timedFixture();
    await renderLogSet(setup);
    await fireEvent.press(screen.getByRole('button', { name: 'digitar o tempo' }));

    await type('1');
    expect(screen.getByText('0:01')).toBeOnTheScreen();
    await type('0', '2');
    expect(screen.getByText('1:02')).toBeOnTheScreen();
    await type('3', '4');
    expect(screen.getByText('10:23')).toBeOnTheScreen();
    await type('5');
    expect(screen.getByText('10:23')).toBeOnTheScreen();
    await press('Apagar');
    await press('Apagar');
    await press('Apagar');
    await press('Apagar');
    await type('1', '9', '0');
    expect(screen.getByText('2:30')).toBeOnTheScreen();
    await press('OK');

    expect(screen.getByLabelText('Tempo, 2 min 30 s, toque para digitar')).toBeOnTheScreen();
    expect(screen.getByText('2:30')).toBeOnTheScreen();
    await conclude();
    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ measure: 'time', seconds: 150 });
  });

  it('shows 99:59 for a time typed past it and stores 5999 s', async () => {
    const setup = timedFixture();
    await renderLogSet(setup);
    await fireEvent.press(screen.getByRole('button', { name: 'digitar o tempo' }));

    await type('9', '9', '9', '9');
    expect(screen.getByText('99:59')).toBeOnTheScreen();
    expect(screen.queryByText('99:99')).not.toBeOnTheScreen();
    await press('OK');
    await conclude();
    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ seconds: 5999 });
  });

  it('shows 2:15 for 1:75 typed and stores 135 s', async () => {
    const setup = timedFixture();
    await renderLogSet(setup);
    await fireEvent.press(screen.getByRole('button', { name: 'digitar o tempo' }));

    await type('1', '7', '5');
    expect(screen.getByText('2:15')).toBeOnTheScreen();
    await press('OK');
    await conclude();
    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ seconds: 135 });
  });

  it('shows the time marked by the stopwatch as a clock on the card, and types it from there', async () => {
    await renderLogSet(timedFixture());
    await startStopwatch();
    await elapse(62_000);
    await stopStopwatch();
    expect(screen.getByText('1:02')).toBeOnTheScreen();
    expect(screen.queryByText('62')).not.toBeOnTheScreen();
    expect(within(screen.getByTestId('seconds-unit')).getByText('min')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Tempo, 1 min 2 s, toque para digitar'));
    // The pad opens on the digits of the time on the card; the first key starts over.
    expect(screen.getByText('1:02')).toBeOnTheScreen();
    await type('9');
    expect(screen.getByText('0:09')).toBeOnTheScreen();
  });

  it('hides the measure selector while the stopwatch runs and while the time is typed', async () => {
    await renderLogSet(timedFixture());
    expect(unitSelector('tempo')).toBeOnTheScreen();

    await startStopwatch();
    expect(unitSelector('tempo')).not.toBeOnTheScreen();
    await stopStopwatch();
    expect(unitSelector('tempo')).toBeOnTheScreen();
    // Away to repetitions and back drops the time that was marked: the card is at the start again.
    await press('Medida desta série: tempo');
    await fireEvent.press(screen.getByRole('radio', { name: 'Repetições' }));
    await press('Medida desta série: repetições');
    await fireEvent.press(screen.getByRole('radio', { name: 'Tempo' }));

    // Typing from the start: a plain "s". After OK the selector is back.
    await fireEvent.press(screen.getByRole('button', { name: 'digitar o tempo' }));
    expect(unitSelector('tempo')).not.toBeOnTheScreen();
    await type('3', '0');
    await press('OK');
    expect(unitSelector('tempo')).toBeOnTheScreen();
  });

  it('switches one set to time from the unit selector and back', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    const [warmup, work1] = setsOf(setup.db, setup.workoutId);

    await press('Medida desta série: repetições');
    expect(screen.getByText('Como medir esta série')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Repetições' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Tempo' })).not.toBeChecked();
    expect(screen.getByTestId('option-icon-repeat', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('option-icon-clock', hidden)).toBeOnTheScreen();
    // "Cancelar" leaves the set as it was.
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByText('Como medir esta série')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Repetições, 12, toque para digitar')).toBeOnTheScreen();

    await press('Medida desta série: repetições');
    await fireEvent.press(screen.getByRole('radio', { name: 'Tempo' }));

    // The card opens at the stopwatch; only this set is headed by "tempo".
    expect(screen.queryByText('Como medir esta série')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Iniciar cronômetro' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Concluir série' })).not.toBeOnTheScreen();
    expect(column(warmup?.id ?? '').getByText('tempo', hidden)).toBeOnTheScreen();
    expect(column(work1?.id ?? '').getByText('reps', hidden)).toBeOnTheScreen();

    await press('Medida desta série: tempo');
    expect(screen.getByRole('radio', { name: 'Tempo' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'Repetições' }));

    expect(screen.getByLabelText('Repetições, 12, toque para digitar')).toBeOnTheScreen();
    expect(screen.getByLabelText('Carga, 20 kg, toque para digitar')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
    expect(column(warmup?.id ?? '').getByText('reps', hidden)).toBeOnTheScreen();
    expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).toBeNull();
  });

  it('records a set switched to time with the time and the load of the card', async () => {
    const setup = fixture();
    await renderLogSet(setup);

    await press('Medida desta série: repetições');
    await fireEvent.press(screen.getByRole('radio', { name: 'Tempo' }));
    await markByTyping('3', '0');
    await conclude();

    const [first, second] = setsOf(setup.db, setup.workoutId);
    expect(first).toMatchObject({ measure: 'time', seconds: 30, reps: null, loadGrams: 20_000 });
    expect(second).toMatchObject({ measure: 'reps', completedAt: null });
  });

  it('keeps the load that was adjusted when the set goes to time and the time is marked', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    await stepValue('Aumentar carga');
    await press('Medida desta série: repetições');
    await fireEvent.press(screen.getByRole('radio', { name: 'Tempo' }));
    await markByTyping('2', '0');
    expect(loadField('22,5')).toBeOnTheScreen();
  });

  it('opens a timed set that no plan gives a load to at 0 kg, so it concludes without the load', async () => {
    const bodyweight: SetDraft = { kind: 'work', loadGrams: null, reps: null, seconds: 45 };
    const setup = timedFixture({ sets: [bodyweight] });
    await renderLogSet(setup);

    await markByTyping('3', '0');
    expect(loadField('0')).toBeOnTheScreen();
    await conclude();

    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({
      measure: 'time',
      seconds: 30,
      loadGrams: 0,
    });
  });

  it('records the timed set once for a double tap on "Concluir série"', async () => {
    const setup = timedFixture();
    await renderLogSet(setup);
    await markByTyping('3', '0');
    // The cooldown is the real one here: the second tap arrives inside it.
    clock.mockImplementation(() => NOW);
    const button = screen.getByRole('button', { name: 'Concluir série' });

    await fireEvent.press(button);
    await fireEvent.press(button);

    const done = setsOf(setup.db, setup.workoutId).filter((set) => set.completedAt !== null);
    expect(done).toHaveLength(1);
    expect(done[0]).toMatchObject({ measure: 'time', seconds: 30 });
  });

  it('steps the time by 5 s with the buttons of the marked time', async () => {
    await renderLogSet(timedFixture());
    await markByTyping('3', '0');

    await stepValue('Aumentar tempo');
    expect(screen.getByLabelText('Tempo, 35 s, toque para digitar')).toBeOnTheScreen();
    await stepValue('Diminuir tempo');
    await stepValue('Diminuir tempo');
    expect(screen.getByLabelText('Tempo, 25 s, toque para digitar')).toBeOnTheScreen();
  });

  it('shows "0:05" after the up triangle, left of the time marked, and no "última vez" phrase', async () => {
    await renderLogSet(timedFixture({ lastTime: true }));

    await markByTyping('5', '5');

    expect(screen.queryByText(/última vez/)).not.toBeOnTheScreen();
    expect(
      within(screen.getByTestId('seconds-diff', hidden)).getByTestId('diff-up', hidden),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('seconds-diff', hidden)).getByText('0:05', hidden),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Tempo, 55 s, 5 segundos a mais que na última vez, toque para digitar'),
    ).toBeOnTheScreen();
  });

  it('shows no difference with the time marked on the first time of an exercise', async () => {
    await renderLogSet(timedFixture());
    await markByTyping('3', '0');
    expect(screen.queryByText(/última vez/)).not.toBeOnTheScreen();
    expect(screen.queryByTestId('seconds-diff', hidden)).not.toBeOnTheScreen();
  });

  it('drops the running stopwatch when leaving for the summary or another exercise', async () => {
    const setup = timedFixture({ sets: [plank, plank, plank] });
    // The first set (a work set) is done, so "Próximo" goes straight on without asking.
    const [firstSet] = setsOf(setup.db, setup.workoutId);
    completeSet(setup.db, firstSet?.id ?? '', {
      kind: 'work',
      measure: 'time',
      loadGrams: 5_000,
      seconds: 45,
    });
    const screenOne = await renderLogSet(setup);
    await elapse(1_000);
    const timersAtRest = jest.getTimerCount();
    await startStopwatch();
    await elapse(5_000);
    expect(jest.getTimerCount()).toBeGreaterThan(timersAtRest);

    await nextExercise();
    expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/1`);
    await fireEvent.press(screen.getByRole('button', { name: 'Resumo do treino' }));
    expect(mockBack).toHaveBeenCalledTimes(1);

    // Back on the exercise: the screen opens at the start, nothing was written.
    await screenOne.unmount();
    // The redraw timer of the stopwatch (and the top bar timer) are not left running behind the screen.
    await elapse(1_000);
    expect(jest.getTimerCount()).toBeLessThanOrEqual(timersAtRest);
    await renderLogSet(setup);
    expect(screen.getByRole('button', { name: 'Iniciar cronômetro' })).toBeOnTheScreen();
    expect(screen.getByText('0:00')).toBeOnTheScreen();
    // The stopwatch wrote nothing: every set but the first is still pending.
    expect(setsOf(setup.db, setup.workoutId).map((set) => set.completedAt !== null)).toEqual([
      true,
      false,
      false,
    ]);
  });

  describe('keeping the screen on', () => {
    const activate = jest.mocked(activateKeepAwakeAsync);
    const deactivate = jest.mocked(deactivateKeepAwake);

    beforeEach(() => {
      activate.mockClear();
      deactivate.mockClear();
    });

    it('keeps the screen on only while the stopwatch runs', async () => {
      const setup = timedFixture({ sets: [plank, plank, plank] });
      const [first, second] = setsOf(setup.db, setup.workoutId);
      const screenOne = await renderLogSet(setup);
      expect(activate).not.toHaveBeenCalled();

      // Stopping lets it go.
      await startStopwatch();
      expect(activate).toHaveBeenCalledTimes(1);
      expect(activate).toHaveBeenLastCalledWith('stopwatch');
      expect(deactivate).not.toHaveBeenCalled();
      await elapse(3_000);
      await stopStopwatch();
      expect(deactivate).toHaveBeenCalledTimes(1);
      expect(deactivate).toHaveBeenLastCalledWith('stopwatch');

      // The set has its time marked and offers no stopwatch: choosing the second set of the bar
      // drops the marked time. Pausing the workout lets it go.
      await fireEvent.press(screen.getByTestId(`plate-bar-item-${second?.id}`));
      await startStopwatch();
      expect(activate).toHaveBeenCalledTimes(2);
      await press('Pausar treino');
      expect(deactivate).toHaveBeenCalledTimes(2);

      // Resuming does not bring the stopwatch back; starting it again does, and choosing another
      // set (the first, still pending) lets it go.
      await fireEvent.press(screen.getByRole('button', { name: 'Continuar treino' }));
      expect(activate).toHaveBeenCalledTimes(2);
      await startStopwatch();
      expect(activate).toHaveBeenCalledTimes(3);
      await fireEvent.press(screen.getByTestId(`plate-bar-item-${first?.id}`));
      expect(deactivate).toHaveBeenCalledTimes(3);

      // Leaving the screen with the stopwatch running lets it go.
      await startStopwatch();
      expect(activate).toHaveBeenCalledTimes(4);
      await screenOne.unmount();
      expect(deactivate).toHaveBeenCalledTimes(4);
    });

    it('does not keep the screen on for a time typed by hand', async () => {
      await renderLogSet(timedFixture());

      await markByTyping('3', '0');

      expect(screen.getByLabelText('Tempo, 30 s, toque para digitar')).toBeOnTheScreen();
      expect(activate).not.toHaveBeenCalled();
    });
  });

  it('cancels a running stopwatch when the running set is removed, writing nothing else', async () => {
    const setup = timedFixture({ sets: [plank, plank, plank] });
    await renderLogSet(setup);
    await elapse(1_000);
    const timersAtRest = jest.getTimerCount();
    await startStopwatch();
    await elapse(5_000);
    expect(screen.getByRole('button', { name: 'Parar' })).toBeOnTheScreen();
    const [running] = setsOf(setup.db, setup.workoutId);
    const measure = answerMeasureInWindow({ x: 120, y: 340, width: 50, height: 34 });

    await fireEvent(screen.getByTestId(`plate-bar-item-${running?.id}`), 'longPress');
    await fireEvent.press(screen.getByRole('button', { name: 'Remover Trab. 1' }));
    measure.mockRestore();

    const left = setsOf(setup.db, setup.workoutId);
    expect(left).toHaveLength(2);
    expect(left.map((set) => set.id)).not.toContain(running?.id);
    // Nothing was written for the others, and the next set opens at the stopwatch, at zero.
    expect(left.every((set) => set.completedAt === null)).toBe(true);
    expect(screen.getByRole('button', { name: 'Iniciar cronômetro' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Parar' })).not.toBeOnTheScreen();
    expect(screen.getByText('0:00')).toBeOnTheScreen();
    // The redraw timer of the stopwatch is not left running.
    await elapse(1_000);
    expect(jest.getTimerCount()).toBe(timersAtRest);
  });

  it('drops the running stopwatch when another set is chosen', async () => {
    const setup = timedFixture();
    await renderLogSet(setup);
    await startStopwatch();
    await elapse(5_000);

    const [, second] = setsOf(setup.db, setup.workoutId);
    await fireEvent.press(screen.getByTestId(`plate-bar-item-${second?.id}`));

    expect(screen.getByRole('button', { name: 'Iniciar cronômetro' })).toBeOnTheScreen();
    expect(screen.getByText('0:00')).toBeOnTheScreen();
  });

  it('corrects a done timed set from its time and load', async () => {
    const setup = timedFixture();
    await renderLogSet(setup);
    await markByTyping('3', '0');
    await conclude();
    const [first] = setsOf(setup.db, setup.workoutId);
    await fireEvent.press(screen.getByTestId(`plate-bar-item-${first?.id}`));

    // The card opens at the time and the load, as stored: no stopwatch.
    expect(screen.getByLabelText('Tempo, 30 s, toque para digitar')).toBeOnTheScreen();
    expect(loadField('5')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Iniciar cronômetro' })).not.toBeOnTheScreen();
    expect(unitSelector('tempo')).toBeOnTheScreen();
    expect(screen.queryByText(/última vez/)).not.toBeOnTheScreen();
    const save = () => screen.getByRole('button', { name: 'Salvar correção' });
    expect(save()).toBeDisabled();

    await stepValue('Aumentar tempo');
    await stepValue('Aumentar carga');
    await fireEvent.press(save());

    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({
      measure: 'time',
      seconds: 35,
      loadGrams: 7_500,
    });
  });

  it('offers "Iniciar cronômetro" at the foot when a done set is switched to time while corrected', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    await conclude();
    const [first] = setsOf(setup.db, setup.workoutId);
    await fireEvent.press(screen.getByTestId(`plate-bar-item-${first?.id}`));
    expect(screen.getByRole('button', { name: 'Salvar correção' })).toBeOnTheScreen();

    await press('Medida desta série: repetições');
    await fireEvent.press(screen.getByRole('radio', { name: 'Tempo' }));

    // The time is not marked yet: the foot starts the stopwatch before it can save the correction.
    expect(screen.getByRole('button', { name: 'Iniciar cronômetro' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Salvar correção' })).not.toBeOnTheScreen();
    await startStopwatch();
    await elapse(20_000);
    await stopStopwatch();
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar correção' }));

    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({
      measure: 'time',
      seconds: 20,
      reps: null,
    });
  });

  it('offers the choice of measure when correcting a set of an ended workout', async () => {
    const setup = timedFixture();
    await renderLogSet(setup);
    await markByTyping('3', '0');
    await conclude();
    finishWorkout(setup.db, setup.workoutId);
    const [first] = setsOf(setup.db, setup.workoutId);
    await fireEvent.press(screen.getByTestId(`plate-bar-item-${first?.id}`));

    await press('Medida desta série: tempo');
    expect(screen.getByText('Como medir esta série')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Repetições' }));
    expect(screen.getByLabelText(/^Repetições,/)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Tempo,/)).not.toBeOnTheScreen();
  });
});

describe('LogSetScreen · updating the routine from the end of an exercise (mockups 215 and 216)', () => {
  /** The routine's planned sets of the first exercise. */
  function plannedOf(db: Db, workoutId: string) {
    const routineId = getWorkout(db, workoutId)?.routineId ?? '';
    return getRoutineDraft(db, routineId)?.draft.variations[0]?.exercises[0]?.sets ?? [];
  }

  it('shows nothing under the done card when today matches the routine', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    for (let done = 0; done < 4; done += 1) await conclude();

    expect(screen.getByText('Séries deste exercício feitas')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Atualizar as/ })).not.toBeOnTheScreen();
  });

  it('offers to update the sets after one more set, and saves them into the routine', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    for (let done = 0; done < 4; done += 1) await conclude();
    await fireEvent.press(screen.getByRole('button', { name: 'Mais uma série' }));
    await conclude();

    const button = screen.getByRole('button', { name: 'Atualizar as séries da ficha' });
    expect(screen.getByLabelText('1 aquec. + 3 trab. → 1 aquec. + 4 trab.')).toBeOnTheScreen();

    await fireEvent.press(button);
    expect(screen.getByText('Atualizar as séries da ficha?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(plannedOf(setup.db, setup.workoutId).map((set) => set.kind)).toEqual([
      'warmup',
      'work',
      'work',
      'work',
      'work',
    ]);
    expect(
      screen.queryByRole('button', { name: 'Atualizar as séries da ficha' }),
    ).not.toBeOnTheScreen();
    expect(screen.getAllByText('Séries atualizadas na ficha').length).toBeGreaterThan(0);
    expect(screen.getByText('agora 1 aquec. + 4 trab.')).toBeOnTheScreen();
  });

  it('scrolls to the end once when the button appears, so it is not left behind the foot (mockup 220)', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    for (let done = 0; done < 4; done += 1) await conclude();
    await fireEvent.press(screen.getByRole('button', { name: 'Mais uma série' }));
    await conclude();

    const scrollToEnd = scrollToEndOf('save-sets-reveal');
    scrollToEnd.mockClear();
    await fireEvent(screen.getByTestId('save-sets-reveal'), 'layout', layoutEvent(0, 320));
    expect(scrollToEnd).toHaveBeenCalledTimes(1);
    // Laid out again (the button changes), it does not pull the screen down again.
    await fireEvent(screen.getByTestId('save-sets-reveal'), 'layout', layoutEvent(0, 320));
    expect(scrollToEnd).toHaveBeenCalledTimes(1);
  });

  it('brings the button back after another set once saved', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    for (let done = 0; done < 4; done += 1) await conclude();
    await fireEvent.press(screen.getByRole('button', { name: 'Mais uma série' }));
    await conclude();
    await fireEvent.press(screen.getByRole('button', { name: 'Atualizar as séries da ficha' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Mais uma série' }));
    await conclude();

    expect(screen.getByRole('button', { name: 'Atualizar as séries da ficha' })).toBeOnTheScreen();
    expect(screen.getByLabelText('1 aquec. + 4 trab. → 1 aquec. + 5 trab.')).toBeOnTheScreen();
  });

  it('offers to update the loads when a work set was heavier, with the heaviest loads', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    await conclude();
    await stepValue('Aumentar carga');
    await conclude();
    await conclude();
    await conclude();

    expect(screen.getByRole('button', { name: 'Atualizar as cargas da ficha' })).toBeOnTheScreen();
    expect(screen.getByText('na ficha 80 kg · hoje 82,5 kg')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Atualizar as cargas da ficha' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(plannedOf(setup.db, setup.workoutId).map((set) => set.loadGrams)).toEqual([
      20_000, 82_500, 80_000, 80_000,
    ]);
    expect(screen.getByText('agora 82,5 kg')).toBeOnTheScreen();
  });

  describe('the whole name of a cut exercise name (mockup 223)', () => {
    it('opens on a tap of the cut name', async () => {
      await renderLogSet(fixture());
      await measureLines('log-set-exercise-name-measure', 3);
      await fireEvent.press(screen.getByText('Remada curvada com barra'));
      expect(screen.getByText('EXERCÍCIO')).toBeOnTheScreen();
    });

    it('does nothing on a tap of a whole name', async () => {
      await renderLogSet(fixture());
      await measureLines('log-set-exercise-name-measure', 1);
      await fireEvent.press(screen.getByText('Remada curvada com barra'));
      expect(screen.queryByText('EXERCÍCIO')).not.toBeOnTheScreen();
    });
  });
});
