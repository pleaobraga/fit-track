import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { BackHandler } from 'react-native';

import { finishWorkout } from '@/db/repositories/workoutLifecycle';
import { applyWorkoutEdits, completeSet, getWorkout } from '@/db/repositories/workouts';
import * as workouts from '@/db/repositories/workouts';
import { exercises } from '@/db/schema';
import type { Db } from '@/db/types';
import type { SetDraft } from '@/domain/routines/types';
import { deliverPickedIds } from '@/features/exercises/pickerResult';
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
import { colors } from '@/theme/tokens';

import LogSetScreen from './LogSetScreen';
import { notifyWorkoutsChanged } from './useWorkout';
import { cooldownClock, resetWriteCooldownForTests, WRITE_COOLDOWN_MS } from './writeCooldown';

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

async function renderLogSet({ db, workoutId }: Fixture, position = 0) {
  mockParams = { id: workoutId, position: String(position) };
  return renderWithProviders(<LogSetScreen />, { db });
}

const press = (label: string) => fireEvent.press(screen.getByLabelText(label));
const conclude = () => fireEvent.press(screen.getByRole('button', { name: 'Concluir série' }));
const column = (setId: string) => within(screen.getByTestId(`plate-bar-item-${setId}`));

const openEditSheet = () => press('Editar exercício');
/** The way the user skips: the pencil, "Pular exercício", then "Pular" on the confirmation. */
async function skipFromSheet() {
  await openEditSheet();
  await fireEvent.press(screen.getByRole('button', { name: 'Pular exercício' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Pular' }));
}

async function chooseKind(name: 'Aquecimento' | 'Trabalho') {
  await fireEvent.press(screen.getByRole('radio', { name }));
}

describe('LogSetScreen', () => {
  it('opens on the first pending set, with its number, kind and the set count', async () => {
    await renderLogSet(fixture());

    expect(screen.getByText('Exercício 1 de 2')).toBeOnTheScreen();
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

    await press('Mostrar a última vez');
    const [warmup, work1, , work3] = setsOf(setup.db, setup.workoutId);
    expect(column(warmup?.id ?? '').getByText('26/11', hidden)).toBeOnTheScreen();
    expect(column(warmup?.id ?? '').getByText('25', hidden)).toBeOnTheScreen();
    expect(column(work1?.id ?? '').getByText('70', hidden)).toBeOnTheScreen();
    expect(column(work3?.id ?? '').getByText('75', hidden)).toBeOnTheScreen();
    expect(column(work3?.id ?? '').getByText('6', hidden)).toBeOnTheScreen();
  });

  it('starts with the comparison hidden and shows the last-time column after the button is pressed', async () => {
    const setup = fixture({ afterEarlier: true });
    await renderLogSet(setup);
    const [warmup] = setsOf(setup.db, setup.workoutId);

    expect(screen.queryByText('26/11', hidden)).not.toBeOnTheScreen();
    expect(column(warmup?.id ?? '').getByText('carga', hidden)).toBeOnTheScreen();
    expect(column(warmup?.id ?? '').getByText('reps', hidden)).toBeOnTheScreen();
    const show = screen.getByRole('button', { name: 'Mostrar a última vez' });
    expect(show).toBeOnTheScreen();

    await fireEvent.press(show);

    expect(screen.getAllByText('26/11', hidden).length).toBeGreaterThan(0);
    expect(column(warmup?.id ?? '').getByText('hoje', hidden)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Mostrar a última vez' })).not.toBeOnTheScreen();

    await press('Esconder a última vez');
    expect(screen.queryByText('26/11', hidden)).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mostrar a última vez' })).toBeOnTheScreen();
  });

  it('hides the comparison again when the screen opens on another exercise', async () => {
    const setup = fixture({ afterEarlier: true });
    const first = await renderLogSet(setup);
    await press('Mostrar a última vez');
    expect(screen.getAllByText('26/11', hidden).length).toBeGreaterThan(0);

    // Going on to another exercise and coming back opens screens that start from nothing.
    await first.unmount();
    await renderLogSet(setup, 1);
    expect(screen.queryByText('26/11', hidden)).not.toBeOnTheScreen();
    await screen.unmount();
    await renderLogSet(setup, 0);

    expect(screen.queryByText('26/11', hidden)).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mostrar a última vez' })).toBeOnTheScreen();
  });

  it('has no comparison button for an exercise that was never done', async () => {
    await renderLogSet(fixture({ afterEarlier: true }), 1);

    expect(screen.getByText('Voador')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Mostrar a última vez')).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Esconder a última vez')).not.toBeOnTheScreen();
  });

  it('records the set, writes its values under the plate and moves to the next pending one', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    const [warmup] = setsOf(setup.db, setup.workoutId);

    await press('Aumentar carga');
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

  it('creates a second warm-up without consuming a planned work set', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    await conclude();

    await chooseKind('Aquecimento');
    expect(screen.getByText('2ª série')).toBeOnTheScreen();
    for (const label of ['aquec. 1', 'aquec. 2', 'trab. 1', 'trab. 2', 'trab. 3']) {
      expect(screen.getByText(label, hidden)).toBeOnTheScreen();
    }
    await conclude();

    const sets = setsOf(setup.db, setup.workoutId);
    expect(sets.map((set) => set.kind)).toEqual(['warmup', 'warmup', 'work', 'work', 'work']);
    expect(sets.map((set) => set.completedAt !== null)).toEqual([true, true, false, false, false]);
    expect(screen.getByText('5 séries: 2 aquec. + 3 trab.')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Trabalho' })).toBeChecked();
    expect(screen.getByText('1ª série')).toBeOnTheScreen();
  });

  it('drops the tentative warm-up when going back to "Trabalho"', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    await conclude();
    await chooseKind('Aquecimento');
    expect(screen.getByText('aquec. 2', hidden)).toBeOnTheScreen();

    await chooseKind('Trabalho');

    expect(screen.queryByText('aquec. 2', hidden)).not.toBeOnTheScreen();
    expect(screen.getByText('1ª série')).toBeOnTheScreen();
    expect(setsOf(setup.db, setup.workoutId)).toHaveLength(4);
  });

  it('offers one more set after the last one, filled like the previous', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    // The dashed plate is there while the set of the turn is a stored one.
    expect(screen.getByText('série', hidden)).toBeOnTheScreen();
    await press('Aumentar carga');
    await conclude();
    await conclude();
    await conclude();
    await press('Aumentar carga');
    await conclude();
    // Every set is done: the card of a done exercise offers one more.
    await fireEvent.press(screen.getByRole('button', { name: '+ Mais uma série' }));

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
    expect(screen.getByRole('button', { name: '+ Mais uma série' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Concluir série' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Aquecimento' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Trabalho' })).not.toBeOnTheScreen();
    // The dashed plate follows the last one, and no plate is the set of the turn.
    expect(screen.getByLabelText('Acrescentar série', hidden)).toBeOnTheScreen();
  });

  it('opens one more set filled like the previous from "+ Mais uma série", as the dashed plate does', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    await press('Aumentar carga');
    await conclude();
    await conclude();
    await conclude();
    await press('Aumentar carga');
    await conclude();

    await fireEvent.press(screen.getByRole('button', { name: '+ Mais uma série' }));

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
    expect(screen.getByText('trab. 4', hidden)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Acrescentar série', hidden)).not.toBeOnTheScreen();
    expect(setsOf(setup.db, setup.workoutId)).toHaveLength(4);
  });

  it('no longer shows "última vez 65 kg, mais 2,5 de hoje", but still carries the difference to the next load', async () => {
    const setup = fixture({ afterEarlier: true });
    await renderLogSet(setup);

    await conclude();
    await press('Aumentar carga');
    await conclude();

    expect(screen.queryByText(/de hoje/)).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Carga, 75 kg, toque para digitar')).toBeOnTheScreen();
    // The line now compares the card with the same set last time: 72,5 × 8.
    expect(screen.getByText('última vez 72,5 kg × 8')).toBeOnTheScreen();
  });

  it('shows "última vez 25 kg × 10", "2,5 kg" after an up triangle in the green and "1 rep" after a down triangle in the red, read as one sentence', async () => {
    const setup = fixture({ afterEarlier: true });
    await renderLogSet(setup);

    expect(screen.getByText('última vez 25 kg × 10')).toBeOnTheScreen();
    expect(screen.getByLabelText('última vez 25 kg, 10 repetições')).toBeOnTheScreen();
    expect(screen.queryByTestId('diff-up')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('diff-down')).not.toBeOnTheScreen();

    await press('Aumentar carga');
    await press('Diminuir repetições');

    expect(screen.getByTestId('diff-up')).toHaveStyle({ borderBottomColor: colors.up });
    expect(screen.getByText('2,5 kg')).toHaveStyle({ color: colors.up });
    expect(screen.getByTestId('diff-down')).toHaveStyle({ borderTopColor: colors.danger });
    expect(screen.getByText('1 rep')).toHaveStyle({ color: colors.danger });
    expect(screen.getByText('última vez 25 kg × 10')).toHaveStyle({ color: colors.textMuted });
    expect(
      screen.getByLabelText(
        'última vez 25 kg, 10 repetições; hoje 2,5 kg a mais, 1 repetição a menos',
      ),
    ).toBeOnTheScreen();
    // The triangles are drawn, not typed.
    expect(screen.queryByText(/[▲▼]/)).not.toBeOnTheScreen();
  });

  it('writes "2 reps" in the plural, and drops the triangle when the value comes back to last time’s', async () => {
    const setup = fixture({ afterEarlier: true });
    await renderLogSet(setup);

    await press('Aumentar repetições');
    await press('Aumentar repetições');
    expect(screen.getByText('2 reps')).toBeOnTheScreen();
    expect(screen.getByTestId('diff-up')).toBeOnTheScreen();

    await press('Diminuir repetições');
    await press('Diminuir repetições');
    expect(screen.queryByTestId('diff-up')).not.toBeOnTheScreen();
    expect(screen.getByText('última vez 25 kg × 10')).toBeOnTheScreen();
  });

  it('follows the number being typed on the pad', async () => {
    const setup = fixture({ afterEarlier: true });
    await renderLogSet(setup);

    await press('Carga, 25 kg, toque para digitar');
    for (const key of ['3', '0']) await press(key);
    expect(screen.getByText('5 kg')).toBeOnTheScreen();
    expect(screen.getByTestId('diff-up')).toBeOnTheScreen();

    await press('Apagar');
    await press('Apagar');
    // Nothing typed: the card's own load is what the line compares.
    expect(screen.queryByTestId('diff-up')).not.toBeOnTheScreen();

    await press('2');
    expect(screen.getByText('23 kg')).toBeOnTheScreen();
    expect(screen.getByTestId('diff-down')).toBeOnTheScreen();
  });

  it('shows "última vez --" on the first time of an exercise, and only the last time when nothing changed', async () => {
    const first = fixture();
    await renderLogSet(first);

    expect(screen.getByText('última vez --')).toBeOnTheScreen();
    expect(screen.getByLabelText('sem registro da última vez')).toBeOnTheScreen();
    await press('Aumentar carga');
    expect(screen.queryByTestId('diff-up')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('diff-down')).not.toBeOnTheScreen();
  });

  it('types a load on the number pad and confirms it with OK', async () => {
    const setup = fixture();
    await renderLogSet(setup);

    await press('Carga, 20 kg, toque para digitar');

    expect(screen.getByText('Remada curvada com barra, 1ª série de aquecimento')).toBeOnTheScreen();
    expect(screen.queryByTestId('plate-bar')).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Acrescentar série', hidden)).not.toBeOnTheScreen();
    for (const key of ['3', '0', 'Vírgula', '5']) await press(key);
    expect(screen.getByText('30,5')).toBeOnTheScreen();
    await press('OK');

    expect(screen.getByLabelText('Carga, 30,5 kg, toque para digitar')).toBeOnTheScreen();
    expect(screen.queryByLabelText('OK')).not.toBeOnTheScreen();
    expect(screen.getByTestId('plate-bar')).toBeOnTheScreen();
    expect(screen.getByText('Exercício 1 de 2')).toBeOnTheScreen();

    await conclude();
    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ loadGrams: 30_500, reps: 12 });
  });

  it('records the number typed on the pad when "Concluir série" is pressed without OK', async () => {
    const setup = fixture();
    await renderLogSet(setup);

    await press('Carga, 20 kg, toque para digitar');
    for (const key of ['6', '7', 'Vírgula', '5']) await press(key);
    await conclude();

    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ loadGrams: 67_500, reps: 12 });
    expect(screen.queryByLabelText('OK')).not.toBeOnTheScreen();
    expect(screen.getByTestId('plate-bar')).toBeOnTheScreen();
    // The next set, not the one just recorded, is the one on the card.
    expect(screen.getByRole('radio', { name: 'Trabalho' })).toBeChecked();
  });

  it('records the reps typed on the pad together with the load already on the card', async () => {
    const setup = fixture();
    await renderLogSet(setup);

    await press('Aumentar carga');
    await press('Repetições, 12, toque para digitar');
    await press('8');
    await conclude();

    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ loadGrams: 22_500, reps: 8 });
    expect(screen.queryByLabelText('OK')).not.toBeOnTheScreen();
  });

  it('disables "Concluir série" while the pad text is empty', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    const button = () => screen.getByRole('button', { name: 'Concluir série' });

    await press('Carga, 20 kg, toque para digitar');
    expect(button()).toBeEnabled();
    await press('Apagar');
    await press('Apagar');
    expect(button()).toBeDisabled();
    await fireEvent.press(button());

    expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).toBeNull();
    expect(screen.getByLabelText('OK')).toBeOnTheScreen();
  });

  it('saves the number typed on the pad when "Salvar correção" is pressed without OK', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    await conclude();
    const [warmup] = setsOf(setup.db, setup.workoutId);
    await fireEvent.press(screen.getByTestId(`plate-bar-item-${warmup?.id}`));
    const save = () => screen.getByRole('button', { name: 'Salvar correção' });
    expect(save()).toBeDisabled();

    // Typing the number the set already has is no correction.
    await press('Carga, 20 kg, toque para digitar');
    for (const key of ['2', '0']) await press(key);
    expect(save()).toBeDisabled();
    await press('Apagar');
    await press('Apagar');
    for (const key of ['2', '5']) await press(key);
    await fireEvent.press(save());

    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ loadGrams: 25_000, reps: 12 });
    expect(screen.queryByLabelText('OK')).not.toBeOnTheScreen();
  });

  it('starts a new number over on the first key, and a backspace first takes one character off the old one', async () => {
    await renderLogSet(fixture());
    // The keys of the pad write digits too, so the typed number is read from its own field.
    const reps = () => within(screen.getByLabelText(/^Repetições, /));

    await press('Repetições, 12, toque para digitar');
    await press('Apagar');
    expect(reps().getByText('1')).toBeOnTheScreen();
    // A key after a backspace continues the number: the pad is no longer fresh.
    await press('5');
    expect(reps().getByText('15')).toBeOnTheScreen();
    await press('OK');
    expect(screen.getByLabelText('Repetições, 15, toque para digitar')).toBeOnTheScreen();

    await press('Repetições, 15, toque para digitar');
    await press('9');
    expect(reps().getByText('9')).toBeOnTheScreen();
  });

  it('closes the number pad without writing on the hardware back button', async () => {
    const addListener = jest.spyOn(BackHandler, 'addEventListener');
    await renderLogSet(fixture());
    const pressHardwareBack = (): boolean => {
      const handlers = addListener.mock.calls.map(([, handler]) => handler);
      return handlers[handlers.length - 1]?.({ type: 'hardwareBackPress', timeStamp: 0 }) ?? false;
    };
    expect(addListener).not.toHaveBeenCalled();
    await press('Repetições, 12, toque para digitar');
    await press('7');

    let handled = false;
    await act(async () => {
      handled = pressHardwareBack();
    });

    expect(handled).toBe(true);
    expect(screen.getByLabelText('Repetições, 12, toque para digitar')).toBeOnTheScreen();
    expect(screen.queryByLabelText('OK')).not.toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
    addListener.mockRestore();
  });

  it('steps the number being typed when a stepper is pressed with the pad open', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    const load = () => within(screen.getByLabelText(/^Carga, /));

    await press('Carga, 20 kg, toque para digitar');
    await press('3');
    await press('0');
    await press('Aumentar carga');
    expect(load().getByText('32,5')).toBeOnTheScreen();
    // The next digit starts a new number over, as on a fresh pad.
    await press('7');
    expect(load().getByText('7')).toBeOnTheScreen();
    await press('Aumentar carga');
    expect(load().getByText('9,5')).toBeOnTheScreen();
    await press('Diminuir carga');
    expect(load().getByText('7')).toBeOnTheScreen();
    // With nothing typed, the step goes from the number the field had.
    await press('Apagar');
    await press('Apagar');
    await press('Aumentar carga');
    expect(load().getByText('22,5')).toBeOnTheScreen();
    await press('OK');

    expect(screen.getByLabelText('Carga, 22,5 kg, toque para digitar')).toBeOnTheScreen();
    await conclude();
    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ loadGrams: 22_500, reps: 12 });
  });

  it('writes nothing of the steps taken with the pad open when it is closed with back', async () => {
    const addListener = jest.spyOn(BackHandler, 'addEventListener');
    await renderLogSet(fixture());
    await press('Repetições, 12, toque para digitar');
    await press('Aumentar repetições');
    await press('Aumentar repetições');
    expect(within(screen.getByLabelText(/^Repetições, /)).getByText('14')).toBeOnTheScreen();

    const handlers = addListener.mock.calls.map(([, handler]) => handler);
    await act(async () => {
      handlers[handlers.length - 1]?.({ type: 'hardwareBackPress', timeStamp: 0 });
    });

    expect(screen.getByLabelText('Repetições, 12, toque para digitar')).toBeOnTheScreen();
    expect(screen.queryByLabelText('OK')).not.toBeOnTheScreen();
    addListener.mockRestore();
  });

  it('keeps the stepper of the other field working on its own while the pad is open', async () => {
    await renderLogSet(fixture());
    await press('Carga, 20 kg, toque para digitar');
    await press('5');

    await press('Aumentar repetições');

    expect(screen.getByLabelText('Repetições, 13, toque para digitar')).toBeOnTheScreen();
    expect(within(screen.getByLabelText(/^Carga, /)).getByText('5')).toBeOnTheScreen();
    expect(screen.getByLabelText('OK')).toBeOnTheScreen();
  });

  it('applies the number typed on one field when the other number is tapped, and opens the pad there', async () => {
    const setup = fixture();
    await renderLogSet(setup);

    await press('Carga, 20 kg, toque para digitar');
    for (const key of ['2', '5']) await press(key);
    await press('Repetições, 12, toque para digitar');

    // The load keeps what was typed, the pad is now the one of the reps (no comma on it).
    expect(screen.getByLabelText('Carga, 25 kg, toque para digitar')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Vírgula')).not.toBeOnTheScreen();
    expect(within(screen.getByLabelText(/^Repetições, /)).getByText('12')).toBeOnTheScreen();
    await press('8');
    await press('OK');
    await conclude();
    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ loadGrams: 25_000, reps: 8 });
  });

  it('keeps the previous number of a field when the other is tapped with nothing typed on it', async () => {
    await renderLogSet(fixture());

    await press('Carga, 20 kg, toque para digitar');
    await press('Apagar');
    await press('Apagar');
    await press('Repetições, 12, toque para digitar');

    expect(screen.getByLabelText('Carga, 20 kg, toque para digitar')).toBeOnTheScreen();
    expect(within(screen.getByLabelText(/^Repetições, /)).getByText('12')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Vírgula')).not.toBeOnTheScreen();
  });

  it('never leaves a field empty when the reps are typed and the load is tapped', async () => {
    const setup = fixture({ firstSets: [{ kind: 'work', loadGrams: null, reps: null }] });
    await renderLogSet(setup);

    await press('Repetições, sem valor, toque para digitar');
    await press('1');
    await press('5');
    await press('Carga, sem valor, toque para digitar');

    expect(screen.getByLabelText('Repetições, 15, toque para digitar')).toBeOnTheScreen();
  });

  it('does not let a set be recorded without reps', async () => {
    const setup = fixture({ firstSets: [{ kind: 'work', loadGrams: null, reps: null }] });
    await renderLogSet(setup);
    const button = () => screen.getByRole('button', { name: 'Concluir série' });
    expect(button()).toBeDisabled();

    await press('Aumentar carga');
    expect(button()).toBeDisabled();
    await fireEvent.press(button());
    expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).toBeNull();

    await press('Aumentar repetições');
    expect(button()).toBeEnabled();
    await press('Diminuir carga');
    await press('Diminuir carga');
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
    await press('Aumentar carga');
    expect(save()).toBeEnabled();
    await fireEvent.press(save());

    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({
      loadGrams: 22_500,
      reps: 12,
      completedAt: doneAt,
    });
    // The screen does not move on its own to another exercise: it goes back to the set of the turn.
    expect(screen.getByText('Exercício 1 de 2')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
  });

  it('returns a done set to pending from the menu', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    await conclude();
    const [warmup] = setsOf(setup.db, setup.workoutId);
    await fireEvent.press(screen.getByTestId(`plate-bar-item-${warmup?.id}`));

    await press('Mais opções');
    expect(screen.queryByText('Remover série')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Desfazer série'));

    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({
      completedAt: null,
      loadGrams: null,
      reps: null,
    });
    expect(screen.getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Aquecimento' })).toBeChecked();
    expect(screen.getByLabelText('Carga, 20 kg, toque para digitar')).toBeOnTheScreen();
  });

  it('removes a pending set from the menu, and shows the reason when it is the only one', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    const [, , work2] = setsOf(setup.db, setup.workoutId);
    await fireEvent.press(screen.getByTestId(`plate-bar-item-${work2?.id}`));

    await press('Mais opções');
    await fireEvent.press(screen.getByText('Remover série'));

    expect(setsOf(setup.db, setup.workoutId)).toHaveLength(3);
    expect(screen.getByText('3 séries: 1 aquec. + 2 trab.')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Aquecimento' })).toBeChecked();

    await screen.unmount();
    await renderLogSet(setup, 1);
    await press('Mais opções');
    await fireEvent.press(screen.getByText('Remover série'));

    expect(screen.getByText('O exercício precisa de pelo menos uma série.')).toBeOnTheScreen();
    expect(setsOf(setup.db, setup.workoutId, 1)).toHaveLength(1);
  });

  describe('during the workout', () => {
    // The set drawing is hidden while paused, like everything else on the screen.
    const concludeWhenPaused = () =>
      fireEvent.press(screen.getByRole('button', { name: 'Concluir série', ...hidden }));

    it('does not record a set while paused', async () => {
      const setup = fixture();
      await renderLogSet(setup);

      await press('Pausar treino');
      await concludeWhenPaused();

      expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).toBeNull();
      expect(screen.getByText(/Treino pausado às/)).toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
      await conclude();
      expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).not.toBeNull();
    });

    it('shows where "Anterior" and "Próximo" lead, and only "Próximo" on the first exercise', async () => {
      const setup = fixture();
      // A work set done (index 0 is the warm-up, which does not count), so "Próximo" goes straight on.
      const [, firstWork] = setsOf(setup.db, setup.workoutId);
      completeSet(setup.db, firstWork?.id ?? '', { kind: 'work', loadGrams: 70_000, reps: 8 });
      await renderLogSet(setup);

      expect(screen.queryByRole('button', { name: /Anterior/ })).not.toBeOnTheScreen();
      const next = screen.getByRole('button', { name: /Próximo/ });
      expect(within(next).getByText('Próximo ›')).toBeOnTheScreen();
      expect(within(next).getByText('Voador')).toBeOnTheScreen();
      await fireEvent.press(next);
      // The other exercise takes the place of this screen: the stack does not grow.
      expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/1`);
      expect(mockPush).not.toHaveBeenCalled();

      await screen.unmount();
      await renderLogSet(setup, 1);
      expect(screen.queryByRole('button', { name: /Próximo/ })).not.toBeOnTheScreen();
      const previous = screen.getByRole('button', { name: /Anterior/ });
      expect(within(previous).getByText('‹ Anterior')).toBeOnTheScreen();
      expect(within(previous).getByText('Remada curvada com barra')).toBeOnTheScreen();
      await fireEvent.press(previous);
      expect(mockReplace).toHaveBeenLastCalledWith(`/workout/${setup.workoutId}/exercise/0`);
    });

    it('leads "Anterior" and "Próximo" by the new order after the exercises were reordered', async () => {
      const setup = fixture();
      const [remada, voador] = getWorkout(setup.db, setup.workoutId)?.exercises ?? [];
      if (!remada || !voador) throw new Error('two exercises expected');
      applyWorkoutEdits(setup.db, setup.workoutId, [
        { workoutExerciseId: voador.id, exerciseId: voador.exerciseId },
        { workoutExerciseId: remada.id, exerciseId: remada.exerciseId },
      ]);
      await renderLogSet(setup);

      expect(screen.queryByRole('button', { name: /Anterior/ })).not.toBeOnTheScreen();
      expect(
        within(screen.getByRole('button', { name: /Próximo/ })).getByText(
          'Remada curvada com barra',
        ),
      ).toBeOnTheScreen();

      await screen.unmount();
      await renderLogSet(setup, 1);
      expect(screen.queryByRole('button', { name: /Próximo/ })).not.toBeOnTheScreen();
      expect(
        within(screen.getByRole('button', { name: /Anterior/ })).getByText('Voador'),
      ).toBeOnTheScreen();
    });

    it('pins "‹ Anterior" and "Próximo ›" at the bottom, only "Próximo" on the first and only "Anterior" on the last', async () => {
      const setup = fixture();
      await renderLogSet(setup);

      // Outside the scroll: the card scrolls under them and is never covered.
      const scroll = within(screen.getByTestId('log-set-scroll'));
      expect(scroll.queryByRole('button', { name: /Próximo/ })).not.toBeOnTheScreen();
      expect(scroll.queryByRole('button', { name: /Anterior/ })).not.toBeOnTheScreen();
      const nav = within(screen.getByTestId('exercise-nav'));
      expect(nav.getByRole('button', { name: /Próximo/ })).toBeOnTheScreen();
      expect(nav.queryByRole('button', { name: /Anterior/ })).not.toBeOnTheScreen();
      expect(screen.getByTestId('log-set-scroll').props.showsVerticalScrollIndicator).toBe(false);

      await screen.unmount();
      await renderLogSet(setup, 1);
      const last = within(screen.getByTestId('exercise-nav'));
      expect(last.getByRole('button', { name: /Anterior/ })).toBeOnTheScreen();
      expect(last.queryByRole('button', { name: /Próximo/ })).not.toBeOnTheScreen();
    });

    it('has no swap and skip buttons at the bottom any more', async () => {
      await renderLogSet(fixture());

      expect(screen.queryByRole('button', { name: 'Trocar exercício' })).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Pular' })).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Pular exercício' })).not.toBeOnTheScreen();
    });

    it('hides the navigation while the number pad is open and brings it back after OK', async () => {
      await renderLogSet(fixture());

      await press('Repetições, 12, toque para digitar');

      expect(screen.queryByRole('button', { name: /Próximo/ })).not.toBeOnTheScreen();
      expect(screen.queryByTestId('exercise-nav')).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Pausar treino' })).toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'OK' }));
      expect(screen.getByRole('button', { name: /Próximo/ })).toBeOnTheScreen();
    });

    it('opens the sheet from the pencil with the exercise name, "Trocar exercício" and "Pular exercício"', async () => {
      await renderLogSet(fixture());
      expect(screen.queryByRole('button', { name: 'Trocar exercício' })).not.toBeOnTheScreen();

      await openEditSheet();

      // The name is on the screen twice now: the heading and the sheet title.
      expect(screen.getAllByText('Remada curvada com barra')).toHaveLength(2);
      expect(screen.getByRole('button', { name: 'Trocar exercício' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Pular exercício' })).toBeOnTheScreen();
      expect(screen.queryByRole('radio', { name: /exercício/ })).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Cancelar' })).toBeOnTheScreen();
    });

    it('closes the sheet on "Cancelar" without doing anything', async () => {
      const setup = fixture();
      await renderLogSet(setup);
      await openEditSheet();

      await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

      expect(screen.queryByRole('button', { name: 'Pular exercício' })).not.toBeOnTheScreen();
      expect(getWorkout(setup.db, setup.workoutId)?.exercises[0]?.skipped).toBe(false);
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('shows no pencil while paused or when correcting a set of an ended workout', async () => {
      const setup = fixture();
      const running = await renderLogSet(setup);
      expect(screen.getByRole('button', { name: 'Editar exercício' })).toBeOnTheScreen();

      await press('Pausar treino');
      expect(screen.queryByRole('button', { name: 'Editar exercício' })).not.toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
      expect(screen.getByRole('button', { name: 'Editar exercício' })).toBeOnTheScreen();

      await running.unmount();
      // A workout with nothing done is discarded when it ends, so one set is recorded first.
      const [first] = setsOf(setup.db, setup.workoutId);
      completeSet(setup.db, first?.id ?? '', { kind: 'warmup', loadGrams: 20_000, reps: 12 });
      finishWorkout(setup.db, setup.workoutId);
      await renderLogSet(setup);
      expect(screen.getByRole('button', { name: 'Voltar' })).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Editar exercício' })).not.toBeOnTheScreen();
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

    it('swaps from the sheet, and warns when the exercise already has a done set', async () => {
      const setup = fixture();
      await renderLogSet(setup);

      await openEditSheet();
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
      await press('Aumentar carga');
      await press('Aumentar repetições');
      await conclude();

      // With a set done the option is still there; the blue warning comes at once, with no picker.
      mockPush.mockClear();
      await openEditSheet();
      await fireEvent.press(screen.getByRole('button', { name: 'Trocar exercício' }));
      expect(mockPush).not.toHaveBeenCalled();

      expect(
        screen.getByText('Este exercício já tem séries feitas e não pode ser trocado.'),
      ).toBeOnTheScreen();
      expect(screen.getByText('Agachamento livre')).toBeOnTheScreen();
    });

    describe('when the exercise is swapped', () => {
      const swapTo = async (setup: Fixture, name: string) => {
        await openEditSheet();
        await fireEvent.press(screen.getByRole('button', { name: 'Trocar exercício' }));
        await act(async () => deliverPickedIds([exerciseId(setup.db, name)]));
      };

      it('starts the new exercise from its own pre-fill, not from what was adjusted on the old one', async () => {
        const setup = fixture();
        await renderLogSet(setup);
        await press('Aumentar carga');
        expect(screen.queryByLabelText('Carga, 20 kg, toque para digitar')).not.toBeOnTheScreen();

        await swapTo(setup, 'Agachamento livre');

        expect(screen.getByText('Agachamento livre')).toBeOnTheScreen();
        // The planned numbers belonged to the old exercise: the new one starts empty.
        expect(screen.getByLabelText('Carga, sem valor, toque para digitar')).toBeOnTheScreen();
      });

      it('closes the number pad when the pencil opens, and writes nothing typed after the swap', async () => {
        const setup = fixture();
        await renderLogSet(setup);
        await press('Carga, 20 kg, toque para digitar');
        await press('7');
        expect(screen.getByLabelText('Carga, 7 kg, toque para digitar')).toBeOnTheScreen();
        expect(screen.getByRole('button', { name: 'OK' })).toBeOnTheScreen();

        await openEditSheet();
        expect(screen.queryByRole('button', { name: 'OK' })).not.toBeOnTheScreen();
        await fireEvent.press(screen.getByRole('button', { name: 'Trocar exercício' }));
        await act(async () => deliverPickedIds([exerciseId(setup.db, 'Agachamento livre')]));

        expect(screen.queryByRole('button', { name: 'OK' })).not.toBeOnTheScreen();
        expect(screen.getByLabelText('Carga, sem valor, toque para digitar')).toBeOnTheScreen();
        expect(setsOf(setup.db, setup.workoutId).every((set) => set.completedAt === null)).toBe(
          true,
        );
      });

      it('forgets the measure chosen for the set on the old exercise', async () => {
        const setup = fixture();
        await renderLogSet(setup);
        await press('Medida desta série: repetições');
        await fireEvent.press(screen.getByRole('radio', { name: 'Tempo (segundos)' }));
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
      await openEditSheet();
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

      await openEditSheet();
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
      expect(screen.getByText('Exercício 1 de 2')).toBeOnTheScreen();

      await openEditSheet();
      await fireEvent.press(screen.getByRole('button', { name: 'Pular exercício' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Pular' }));

      expect(getWorkout(setup.db, setup.workoutId)?.exercises[0]?.skipped).toBe(true);
      expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/1`);
      expect(mockBack).not.toHaveBeenCalled();
      expect(screen.queryByText('Pular Remada curvada com barra?')).not.toBeOnTheScreen();
    });

    describe('on "Próximo" with no work set done', () => {
      const ASK = 'Pular Remada curvada com barra?';
      const REASON = 'Nenhuma série de trabalho foi feita neste exercício.';
      const next = () => fireEvent.press(screen.getByRole('button', { name: /Próximo/ }));

      it('asks "Pular Remada curvada com barra?" with the reason on "Próximo"', async () => {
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
        expect(screen.getByText('Exercício 1 de 2')).toBeOnTheScreen();
      });

      it('skips and opens the next exercise on "Pular", as the pencil does', async () => {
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

        it('gives the same line on the dialog of the pencil, and none once a set is done', async () => {
          const setup = warmupsOnly();
          await renderLogSet(setup);
          await openEditSheet();
          await fireEvent.press(screen.getByRole('button', { name: 'Pular exercício' }));
          expect(screen.getByText(NO_SET_REASON)).toBeOnTheScreen();
          expect(screen.queryByText(REASON)).not.toBeOnTheScreen();
          await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

          await conclude();
          await openEditSheet();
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

      it('never asks on "Anterior"', async () => {
        const setup = fixture();
        await renderLogSet(setup, 1);

        await fireEvent.press(screen.getByRole('button', { name: /Anterior/ }));

        expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/0`);
        expect(screen.queryByText('Pular Voador?')).not.toBeOnTheScreen();
      });

      it('keeps the dialog of the pencil without the line when a work set is done', async () => {
        const setup = fixture();
        const [, firstWork] = setsOf(setup.db, setup.workoutId);
        completeSet(setup.db, firstWork?.id ?? '', { kind: 'work', loadGrams: 70_000, reps: 8 });
        await renderLogSet(setup);

        await openEditSheet();
        await fireEvent.press(screen.getByRole('button', { name: 'Pular exercício' }));

        expect(screen.getByText(ASK)).toBeOnTheScreen();
        expect(screen.queryByText(REASON)).not.toBeOnTheScreen();
      });

      it('gives the reason on the dialog of the pencil when no work set is done', async () => {
        const setup = fixture();
        await renderLogSet(setup);

        await openEditSheet();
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

  describe('ending the workout once everything is done', () => {
    /** Every set of the workout done, but for the sets of the exercise at `leave`. */
    function finishAll({ db, workoutId }: Fixture, leave?: number) {
      getWorkout(db, workoutId)?.exercises.forEach((exercise, index) => {
        if (index === leave) return;
        for (const set of exercise.sets) {
          completeSet(db, set.id, { kind: set.kind, loadGrams: 20_000, reps: 10 });
        }
      });
    }
    const endButton = () => screen.queryByRole('button', { name: 'Encerrar treino' });
    const nextButton = () => screen.queryByRole('button', { name: /Próximo/ });
    const asked = () => screen.queryByText('Encerrar o treino?');

    it('swaps "Próximo ›" for "Encerrar treino" on any exercise, and leaves the card of the exercise as it is', async () => {
      const setup = fixture();
      finishAll(setup);

      const first = await renderLogSet(setup, 0);
      expect(endButton()).toBeOnTheScreen();
      expect(nextButton()).not.toBeOnTheScreen();
      expect(screen.getByText('Séries deste exercício feitas')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Editar exercício' })).toBeOnTheScreen();
      await first.unmount();

      await renderLogSet(setup, 1);
      expect(endButton()).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: /Anterior/ })).toBeOnTheScreen();
      expect(screen.getByText('Séries deste exercício feitas')).toBeOnTheScreen();
    });

    it('draws it in the box of the navigation buttons, outlined and written in the accent colour', async () => {
      const setup = fixture();
      finishAll(setup);
      await renderLogSet(setup, 1);

      const button = screen.getByRole('button', { name: 'Encerrar treino' });
      expect(button).toHaveStyle({ minHeight: 52, borderColor: colors.accent });
      expect(within(button).getByText('Encerrar treino')).toHaveStyle({ color: colors.accent });
      expect(
        within(screen.getByTestId('exercise-nav')).getByRole('button', { name: 'Encerrar treino' }),
      ).toBe(button);
      expect(JSON.stringify(screen.toJSON())).toContain('lucide-circle-check-big');
    });

    it('shows no "Encerrar treino" while a set is pending, on any exercise', async () => {
      const setup = fixture();
      finishAll(setup, 1);

      const first = await renderLogSet(setup, 0);
      expect(endButton()).not.toBeOnTheScreen();
      expect(nextButton()).toBeOnTheScreen();
      await first.unmount();

      await renderLogSet(setup, 1);
      expect(endButton()).not.toBeOnTheScreen();
    });

    it('counts a skipped exercise as done', async () => {
      const setup = fixture();
      finishAll(setup, 1);
      const [voador] = getWorkout(setup.db, setup.workoutId)?.exercises.slice(1) ?? [];
      workouts.setExerciseSkipped(setup.db, voador?.id ?? '', true);

      await renderLogSet(setup, 0);

      expect(endButton()).toBeOnTheScreen();
    });

    it('brings "Próximo ›" back when a set is undone, and takes "Encerrar treino" back when it is done again', async () => {
      const setup = fixture();
      finishAll(setup);
      await renderLogSet(setup, 0);
      expect(endButton()).toBeOnTheScreen();
      const [warmup] = setsOf(setup.db, setup.workoutId);
      await fireEvent.press(screen.getByTestId(`plate-bar-item-${warmup?.id}`));

      await press('Mais opções');
      await fireEvent.press(screen.getByText('Desfazer série'));

      expect(endButton()).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: /Próximo/ })).toBeOnTheScreen();

      await conclude();

      expect(endButton()).toBeOnTheScreen();
      expect(nextButton()).not.toBeOnTheScreen();
    });

    it('keeps "Encerrar treino" while one more set is written, so more sets can follow', async () => {
      const setup = fixture();
      finishAll(setup);
      await renderLogSet(setup, 0);

      // With everything done the card offers one more set, ready to be recorded once asked.
      await fireEvent.press(screen.getByRole('button', { name: '+ Mais uma série' }));
      expect(screen.getByText('4ª série')).toBeOnTheScreen();
      expect(setsOf(setup.db, setup.workoutId)).toHaveLength(4);
      expect(endButton()).toBeOnTheScreen();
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
      expect(mockPush).toHaveBeenCalledWith(`/workout/${setup.workoutId}`);
      expect(screen.getByText('Treino encerrado')).toBeOnTheScreen();
    });

    it('is not offered when an ended workout is opened to be corrected', async () => {
      const setup = fixture();
      finishAll(setup);
      finishWorkout(setup.db, setup.workoutId);

      await renderLogSet(setup, 1);

      expect(endButton()).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: /Anterior/ })).toBeOnTheScreen();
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

    it('shows no pause, pencil, swap or skip in an ended workout', async () => {
      const setup = endedFixture(true);
      const running = await renderLogSet(setup);
      expect(screen.getByText(/última vez/)).toBeOnTheScreen();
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
      // The line is there while correcting too.
      expect(screen.getByText(/última vez/)).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: /Próximo/ })).toBeOnTheScreen();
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

      await press('Mostrar a última vez');

      const [set] = setsOf(db, ended);
      expect(column(set?.id ?? '').getByText('10/11')).toBeOnTheScreen();
      expect(column(set?.id ?? '').getByText('24/11')).toBeOnTheScreen();
      expect(screen.queryByText('hoje')).not.toBeOnTheScreen();
    });

    it('never asks on "Próximo" in an ended workout opened to be corrected', async () => {
      const setup = fixture();
      const voador = getWorkout(setup.db, setup.workoutId)?.exercises[1]?.sets[0];
      completeSet(setup.db, voador?.id ?? '', { kind: 'work', loadGrams: 30_000, reps: 12 });
      finishWorkout(setup.db, setup.workoutId);

      await renderLogSet(setup, 0);
      await fireEvent.press(screen.getByRole('button', { name: /Próximo/ }));

      expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/1`);
      expect(screen.queryByText('Pular Remada curvada com barra?')).not.toBeOnTheScreen();
      expect(
        screen.queryByText('Nenhuma série de trabalho foi feita neste exercício.'),
      ).not.toBeOnTheScreen();
      expect(getWorkout(setup.db, setup.workoutId)?.exercises[0]?.skipped).toBe(false);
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
      await press('Aumentar carga');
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
    expect(screen.getByText('3 de 3 séries · tempo total 2 min 15 s')).toBeOnTheScreen();
  });
  const startStopwatch = () => press('Iniciar cronômetro');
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
    expect(screen.getByRole('button', { name: 'Iniciar cronômetro' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'digitar o tempo' })).toBeOnTheScreen();
    expect(unitSelector('tempo')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Concluir série' })).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Carga,/)).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Aumentar tempo')).not.toBeOnTheScreen();
    expect(screen.queryByText(/última vez/)).not.toBeOnTheScreen();
    // The rest of the screen is the one of today.
    expect(screen.getByText('Exercício 1 de 2')).toBeOnTheScreen();
    expect(screen.getByTestId('plate-bar')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Próximo/ })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Trabalho' })).toBeChecked();
  });

  it('runs the stopwatch, stops it and shows the time, the load and "Concluir série"', async () => {
    const setup = timedFixture();
    await renderLogSet(setup);

    await startStopwatch();
    // Only the time and "Parar": no selector, no way to type, no load, no way to conclude.
    expect(screen.getByText('0:00')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Parar' })).toBeOnTheScreen();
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

    await press('Parar');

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

  it('ignores the steppers and the tap on the time for 500 ms after "Parar", then steps it', async () => {
    let now = 10_000;
    clock.mockImplementation(() => now);
    await renderLogSet(timedFixture());
    await startStopwatch();
    await elapse(30_000);

    await press('Parar');
    // The second tap of a double tap lands where "Parar" was: the card is on the time now.
    await press('Aumentar tempo');
    expect(screen.getByLabelText('Tempo, 30 s, toque para digitar')).toBeOnTheScreen();
    await press('Diminuir tempo');
    expect(screen.getByLabelText('Tempo, 30 s, toque para digitar')).toBeOnTheScreen();
    await press('Tempo, 30 s, toque para digitar');
    expect(screen.queryByRole('button', { name: 'OK' })).not.toBeOnTheScreen();

    now += 499;
    await press('Aumentar tempo');
    expect(screen.getByLabelText('Tempo, 30 s, toque para digitar')).toBeOnTheScreen();

    now += 1;
    await press('Aumentar tempo');
    expect(screen.getByLabelText('Tempo, 35 s, toque para digitar')).toBeOnTheScreen();
    await press('Tempo, 35 s, toque para digitar');
    expect(screen.getByRole('button', { name: 'OK' })).toBeOnTheScreen();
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

    // The number pad of seconds, the header of today's pad, only the time field and a plain "s".
    expect(screen.getByText('Abdominal infra, 1ª série de trabalho')).toBeOnTheScreen();
    expect(screen.getByText('50')).toBeOnTheScreen();
    expect(within(screen.getByTestId('seconds-unit')).getByText('s')).toBeOnTheScreen();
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
    expect(screen.getByText('40')).toBeOnTheScreen();
    await press('Aumentar tempo');
    expect(screen.getByText('45')).toBeOnTheScreen();
    await press('Diminuir tempo');
    await press('OK');

    expect(screen.getByLabelText('Tempo, 40 s, toque para digitar')).toBeOnTheScreen();
    expect(loadField('0')).toBeOnTheScreen();
    expect(screen.queryByLabelText('OK')).not.toBeOnTheScreen();
    expect(screen.getByText('Exercício 1 de 2')).toBeOnTheScreen();
    expect(setsOf(setup.db, setup.workoutId)[0]?.completedAt).toBeNull();
    await conclude();
    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ measure: 'time', seconds: 40 });
  });

  it('opens "digitar o tempo" with the planned time, or empty when there is none', async () => {
    await renderLogSet(timedFixture());
    await fireEvent.press(screen.getByRole('button', { name: 'digitar o tempo' }));
    expect(screen.getByText('45')).toBeOnTheScreen();
    await press('Apagar');
    await press('Apagar');
    expect(screen.getByRole('button', { name: 'OK' })).toBeDisabled();
  });

  it('opens "digitar o tempo" empty when neither the plan nor the last time has a time', async () => {
    const none: SetDraft = { kind: 'work', loadGrams: null, reps: null, seconds: null };
    await renderLogSet(timedFixture({ sets: [none] }));
    await fireEvent.press(screen.getByRole('button', { name: 'digitar o tempo' }));
    expect(screen.getByRole('button', { name: 'OK' })).toBeDisabled();
    expect(screen.queryByText('45')).not.toBeOnTheScreen();
  });

  it('hides the measure selector while the stopwatch runs and while the time is typed', async () => {
    await renderLogSet(timedFixture());
    expect(unitSelector('tempo')).toBeOnTheScreen();

    await startStopwatch();
    expect(unitSelector('tempo')).not.toBeOnTheScreen();
    await press('Parar');
    expect(unitSelector('tempo')).toBeOnTheScreen();
    // Away to repetitions and back drops the time that was marked: the card is at the start again.
    await press('Medida desta série: tempo');
    await fireEvent.press(screen.getByRole('radio', { name: 'Repetições' }));
    await press('Medida desta série: repetições');
    await fireEvent.press(screen.getByRole('radio', { name: 'Tempo (segundos)' }));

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
    expect(screen.getByRole('radio', { name: 'Tempo (segundos)' })).not.toBeChecked();
    expect(screen.getByTestId('option-icon-repeat', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('option-icon-clock', hidden)).toBeOnTheScreen();
    // "Cancelar" leaves the set as it was.
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByText('Como medir esta série')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Repetições, 12, toque para digitar')).toBeOnTheScreen();

    await press('Medida desta série: repetições');
    await fireEvent.press(screen.getByRole('radio', { name: 'Tempo (segundos)' }));

    // The card opens at the stopwatch; only this set is headed by "tempo".
    expect(screen.queryByText('Como medir esta série')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Iniciar cronômetro' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Concluir série' })).not.toBeOnTheScreen();
    expect(column(warmup?.id ?? '').getByText('tempo', hidden)).toBeOnTheScreen();
    expect(column(work1?.id ?? '').getByText('reps', hidden)).toBeOnTheScreen();

    await press('Medida desta série: tempo');
    expect(screen.getByRole('radio', { name: 'Tempo (segundos)' })).toBeChecked();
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
    await fireEvent.press(screen.getByRole('radio', { name: 'Tempo (segundos)' }));
    await markByTyping('3', '0');
    await conclude();

    const [first, second] = setsOf(setup.db, setup.workoutId);
    expect(first).toMatchObject({ measure: 'time', seconds: 30, reps: null, loadGrams: 20_000 });
    expect(second).toMatchObject({ measure: 'reps', completedAt: null });
  });

  it('keeps the load that was adjusted when the set goes to time and the time is marked', async () => {
    const setup = fixture();
    await renderLogSet(setup);
    await press('Aumentar carga');
    await press('Medida desta série: repetições');
    await fireEvent.press(screen.getByRole('radio', { name: 'Tempo (segundos)' }));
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

  it('saves the typed seconds when "Concluir série" is pressed with the pad open', async () => {
    const setup = timedFixture();
    await renderLogSet(setup);
    await markByTyping('3', '0');

    await press('Tempo, 30 s, toque para digitar');
    // The load stays in view beside the pad on the time.
    expect(loadField('5')).toBeOnTheScreen();
    expect(unitSelector('tempo')).not.toBeOnTheScreen();
    expect(within(screen.getByTestId('seconds-unit')).getByText('s')).toBeOnTheScreen();
    await type('4', '0');
    await conclude();

    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ measure: 'time', seconds: 40 });
    expect(screen.queryByLabelText('OK')).not.toBeOnTheScreen();
  });

  it('records the load typed on the pad together with the time on the card', async () => {
    const setup = timedFixture();
    await renderLogSet(setup);
    await markByTyping('3', '0');

    await press('Carga, 5 kg, toque para digitar');
    expect(unitSelector('tempo')).not.toBeOnTheScreen();
    await type('1', '2');
    await conclude();

    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({ seconds: 30, loadGrams: 12_000 });
  });

  it('steps the time by 5 s with the buttons of the marked time', async () => {
    await renderLogSet(timedFixture());
    await markByTyping('3', '0');

    await press('Aumentar tempo');
    expect(screen.getByLabelText('Tempo, 35 s, toque para digitar')).toBeOnTheScreen();
    await press('Diminuir tempo');
    await press('Diminuir tempo');
    expect(screen.getByLabelText('Tempo, 25 s, toque para digitar')).toBeOnTheScreen();
  });

  it('shows the last time line with the time marked, with "5 s" after the up triangle', async () => {
    await renderLogSet(timedFixture({ lastTime: true }));

    await markByTyping('5', '5');

    expect(screen.getByText('última vez 50 s')).toBeOnTheScreen();
    expect(screen.getByTestId('diff-up')).toBeOnTheScreen();
    expect(screen.getByText('5 s')).toBeOnTheScreen();
  });

  it('shows "última vez --" with the time marked on the first time of an exercise', async () => {
    await renderLogSet(timedFixture());
    await markByTyping('3', '0');
    expect(screen.getByText('última vez --')).toBeOnTheScreen();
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

    await fireEvent.press(screen.getByRole('button', { name: /Próximo/ }));
    expect(mockReplace).toHaveBeenCalledWith(`/workout/${setup.workoutId}/exercise/1`);
    await fireEvent.press(screen.getByRole('button', { name: 'Resumo do treino' }));
    expect(mockBack).toHaveBeenCalledTimes(1);

    // Back on the exercise: the screen opens at the start, nothing was written.
    await screenOne.unmount();
    // The redraw timer of the stopwatch is not left running behind the screen.
    await elapse(1_000);
    expect(jest.getTimerCount()).toBe(timersAtRest);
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
      await press('Parar');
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
      await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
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
    expect(screen.getByText(/última vez/)).toBeOnTheScreen();
    const save = () => screen.getByRole('button', { name: 'Salvar correção' });
    expect(save()).toBeDisabled();

    await press('Aumentar tempo');
    await press('Aumentar carga');
    await fireEvent.press(save());

    expect(setsOf(setup.db, setup.workoutId)[0]).toMatchObject({
      measure: 'time',
      seconds: 35,
      loadGrams: 7_500,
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
