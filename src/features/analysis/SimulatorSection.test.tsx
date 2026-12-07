import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { BackHandler, StyleSheet } from 'react-native';

import * as analysisQueries from '@/db/repositories/analysisQueries';
import { listExercises, saveExercise, setExerciseLoadType } from '@/db/repositories/exercises';
import type { Db } from '@/db/types';
import { listErrors } from '@/errors/errorLog';
import { finishTestWorkout } from '@/testing/analysisFixtures';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { exerciseId, saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { colors } from '@/theme/tokens';

import { deliverPickedIds } from '../exercises/pickerResult';
import { SimulatorSection } from './SimulatorSection';
import { resetSimulatorForTests } from './useSimulator';

const mockPush = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

beforeEach(() => {
  mockPush.mockReset();
  resetSimulatorForTests();
});
afterEach(() => {
  // A pick left waiting by a test must not reach the next one.
  deliverPickedIds([]);
  jest.restoreAllMocks();
});

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const pressKeys = async (...keys: string[]) => {
  for (const key of keys) await press(key);
};

const FIELD_ENTRY = {
  sets: 'Séries',
  reps: 'Repetições',
  load: 'Carga',
} as const;

/** The field of a combination as the screen reader names it, whatever its value is. */
function field(kind: keyof typeof FIELD_ENTRY, letter: string) {
  return screen.getByRole('button', {
    name: new RegExp(`^${FIELD_ENTRY[kind]} da combinação ${letter}, `),
  });
}

/** Types a number into a field of a combination and confirms it. */
async function type(kind: keyof typeof FIELD_ENTRY, letter: string, ...keys: string[]) {
  await fireEvent.press(field(kind, letter));
  await pressKeys(...keys);
  await press('OK');
}

/** The bar is hidden from a screen reader on purpose, so the queries must look at hidden elements. */
const HIDDEN = { includeHiddenElements: true };

const barWidth = (letter: string): number => {
  const style = StyleSheet.flatten(
    screen.getByTestId(`combination-bar-${letter}`, HIDDEN).props.style,
  );
  return Number.parseFloat(String(style.width));
};

async function renderSection(db: Db = seededDb()) {
  await renderWithProviders(<SimulatorSection />, { db });
  return db;
}

/** A finished workout of Remada curvada com barra on 26/11: three work sets of 10 × 67,5 kg. */
function dbWithRemada() {
  const db = seededDb();
  finishTestWorkout(db, {
    routineId: saveTestRoutine(db),
    start: new Date(2026, 10, 26, 18),
    done: [
      {
        exercise: 'Remada curvada com barra',
        sets: [
          { kind: 'work', loadGrams: 67_500, reps: 10 },
          { kind: 'work', loadGrams: 67_500, reps: 10 },
          { kind: 'work', loadGrams: 67_500, reps: 10 },
        ],
      },
    ],
  });
  return { db, id: exerciseId(db, 'Remada curvada com barra') };
}

/** A finished workout of Remada curvada com barra on 26/11: two work sets, 70 × 10 and 70 × 8. */
function dbWithUnevenRemada() {
  const db = seededDb();
  finishTestWorkout(db, {
    routineId: saveTestRoutine(db),
    start: new Date(2026, 10, 26, 18),
    done: [
      {
        exercise: 'Remada curvada com barra',
        sets: [
          { kind: 'work', loadGrams: 70_000, reps: 10 },
          { kind: 'work', loadGrams: 70_000, reps: 8 },
        ],
      },
    ],
  });
  return { db, id: exerciseId(db, 'Remada curvada com barra') };
}

/** A finished workout of a per-side Remada curvada com barra on 26/11: two work sets of 12 × 20 kg a side. */
function dbWithPerSideRemada() {
  const db = seededDb();
  const id = exerciseId(db, 'Remada curvada com barra');
  setExerciseLoadType(db, id, 'per_side');
  finishTestWorkout(db, {
    routineId: saveTestRoutine(db),
    start: new Date(2026, 10, 26, 18),
    done: [
      {
        exercise: 'Remada curvada com barra',
        sets: [
          { kind: 'work', loadGrams: 20_000, reps: 12 },
          { kind: 'work', loadGrams: 20_000, reps: 12 },
        ],
      },
    ],
  });
  return { db, id };
}

describe('SimulatorSection', () => {
  it('starts with two combinations and the sentence saying they are equal', async () => {
    await renderSection();

    expect(
      screen.getByText('Compare combinações de séries, repetições e carga pelo trabalho.'),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Usar a última sessão de um exercício' }),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Combinação A, 500 kg de trabalho')).toBeOnTheScreen();
    expect(screen.getByLabelText('Combinação B, 500 kg de trabalho')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Combinação C/)).not.toBeOnTheScreen();
    expect(screen.getByText('As combinações geram o mesmo trabalho.')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Séries da combinação A, 1, toque para digitar' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Repetições da combinação A, 10, toque para digitar' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Carga da combinação B, 50 kg, toque para digitar' }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Adicionar combinação' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Remover combinação/ })).not.toBeOnTheScreen();
    expect(barWidth('A')).toBe(100);
    expect(barWidth('B')).toBe(100);
  });

  it('recalculates the work, the bars and the sentence when a field changes', async () => {
    await renderSection();

    await type('reps', 'A', '1', '5');
    await type('load', 'A', '5', '9');
    await type('reps', 'B', '8');
    await type('load', 'B', '7', '0');

    expect(screen.getByLabelText('Combinação A, 885 kg de trabalho')).toBeOnTheScreen();
    expect(screen.getByLabelText('Combinação B, 560 kg de trabalho')).toBeOnTheScreen();
    expect(
      screen.getByText('A combinação A gera 325 kg a mais de trabalho que a B, 58% a mais.'),
    ).toBeOnTheScreen();
    expect(barWidth('A')).toBe(100);
    expect(barWidth('B')).toBeCloseTo(63.3, 1);
    expect(screen.queryByLabelText('OK')).not.toBeOnTheScreen();
  });

  it('types a load with a comma on the number pad', async () => {
    await renderSection();

    await fireEvent.press(field('load', 'A'));
    await pressKeys('6', '7', 'Vírgula', '5');
    // What is typed is what the field shows while the pad is open.
    expect(within(field('load', 'A')).getByText('67,5')).toBeOnTheScreen();
    await press('OK');

    expect(
      screen.getByRole('button', { name: 'Carga da combinação A, 67,5 kg, toque para digitar' }),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Combinação A, 675 kg de trabalho')).toBeOnTheScreen();
  });

  it('refuses zero sets and zero reps, and accepts zero load', async () => {
    await renderSection();
    const ok = () => screen.getByRole('button', { name: 'OK' });

    await fireEvent.press(field('sets', 'A'));
    await pressKeys('0');
    expect(ok()).toBeDisabled();
    // "0" then "1" is 1, and two more zeros make 100: over the limit of 99 sets.
    await pressKeys('1', '0', '0');
    expect(ok()).toBeDisabled();
    await pressKeys('Apagar');
    expect(ok()).toBeEnabled();
    await press('OK');
    expect(
      screen.getByRole('button', { name: 'Séries da combinação A, 10, toque para digitar' }),
    ).toBeOnTheScreen();

    await fireEvent.press(field('reps', 'A'));
    await pressKeys('0');
    expect(ok()).toBeDisabled();
    await pressKeys('Apagar');
    expect(ok()).toBeDisabled();
    await pressKeys('9', '9', '9');
    expect(ok()).toBeEnabled();
    await press('OK');
    expect(
      screen.getByRole('button', { name: 'Repetições da combinação A, 999, toque para digitar' }),
    ).toBeOnTheScreen();

    await fireEvent.press(field('load', 'A'));
    await pressKeys('0');
    expect(ok()).toBeEnabled();
    await press('OK');
    expect(screen.getByLabelText('Combinação A, 0 kg de trabalho')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Carga da combinação A, 0 kg, toque para digitar' }),
    ).toBeOnTheScreen();
  });

  it('keeps the value when the entry is emptied, and closes the pad on the hardware back button', async () => {
    const addListener = jest.spyOn(BackHandler, 'addEventListener');
    await renderSection();
    const pressHardwareBack = (): boolean => {
      const handlers = addListener.mock.calls.map(([, handler]) => handler);
      return handlers[handlers.length - 1]?.({ type: 'hardwareBackPress', timeStamp: 0 }) ?? false;
    };
    expect(addListener).not.toHaveBeenCalled();

    await fireEvent.press(field('reps', 'A'));
    await pressKeys('Apagar', 'Apagar');
    expect(screen.getByRole('button', { name: 'OK' })).toBeDisabled();
    await pressKeys('7');

    let handled = false;
    await act(async () => {
      handled = pressHardwareBack();
    });

    expect(handled).toBe(true);
    expect(screen.queryByRole('button', { name: 'OK' })).not.toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Repetições da combinação A, 10, toque para digitar' }),
    ).toBeOnTheScreen();
  });

  it('takes what was typed when another field is pressed with the pad open', async () => {
    await renderSection();

    await fireEvent.press(field('sets', 'A'));
    await pressKeys('4');
    await fireEvent.press(field('reps', 'B'));

    expect(
      screen.getByRole('button', { name: 'Séries da combinação A, 4, toque para digitar' }),
    ).toBeOnTheScreen();
    expect(within(field('reps', 'B')).getByText('10')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'OK' })).toBeEnabled();
  });

  it('reopens a field pressed again showing what was typed, and keeps it on OK', async () => {
    await renderSection();

    await fireEvent.press(field('sets', 'A'));
    await pressKeys('1', '2');
    await fireEvent.press(field('sets', 'A'));

    // The pad is still open for that field, now showing the number it just took.
    expect(within(field('sets', 'A')).getByText('12')).toBeOnTheScreen();
    await press('OK');
    expect(
      screen.getByRole('button', { name: 'Séries da combinação A, 12, toque para digitar' }),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Combinação A, 6.000 kg de trabalho')).toBeOnTheScreen();
  });

  it('takes a valid typed number before opening the picker', async () => {
    await renderSection();

    await fireEvent.press(field('reps', 'B'));
    await pressKeys('1', '2');
    await press('Usar a última sessão de um exercício');

    expect(screen.queryByRole('button', { name: 'OK' })).not.toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Repetições da combinação B, 12, toque para digitar' }),
    ).toBeOnTheScreen();
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('leaves the field as it was when what is typed is not a number, as the picker opens', async () => {
    await renderSection();

    await fireEvent.press(field('reps', 'B'));
    await pressKeys('Apagar', 'Apagar');
    await press('Usar a última sessão de um exercício');

    expect(screen.queryByRole('button', { name: 'OK' })).not.toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Repetições da combinação B, 10, toque para digitar' }),
    ).toBeOnTheScreen();
  });

  it('gives each of the six combinations its own colour (mockup 164, D30)', async () => {
    await renderSection();
    for (let added = 0; added < 4; added += 1) await press('Adicionar combinação');

    const barColor = (letter: string) =>
      StyleSheet.flatten(screen.getByTestId(`combination-bar-${letter}`, HIDDEN).props.style)
        .backgroundColor;
    expect(['A', 'B', 'C', 'D', 'E', 'F'].map(barColor)).toEqual(
      colors.combinations.map((combination) => combination.color),
    );
  });

  it('adds combinations up to six and then hides the button', async () => {
    await renderSection();

    for (const letter of ['C', 'D', 'E', 'F']) {
      await press('Adicionar combinação');
      expect(screen.getByLabelText(`Combinação ${letter}, 500 kg de trabalho`)).toBeOnTheScreen();
    }

    expect(screen.queryByRole('button', { name: 'Adicionar combinação' })).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Combinação G/)).not.toBeOnTheScreen();
  });

  it('removes a combination only when there are more than two', async () => {
    await renderSection();
    expect(screen.queryByRole('button', { name: /^Remover combinação/ })).not.toBeOnTheScreen();
    await type('reps', 'A', '1');
    await press('Adicionar combinação');
    expect(screen.getByRole('button', { name: 'Remover combinação C' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Remover combinação A' })).toBeOnTheScreen();

    await press('Remover combinação A');

    // B is now the first one, and with two left nothing can be removed.
    expect(screen.queryByLabelText(/^Combinação C/)).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Combinação A, 500 kg de trabalho')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Remover combinação/ })).not.toBeOnTheScreen();
  });

  it('closes the pad when a combination is removed', async () => {
    await renderSection();
    await press('Adicionar combinação');
    await fireEvent.press(field('sets', 'C'));
    expect(screen.getByRole('button', { name: 'OK' })).toBeOnTheScreen();

    await press('Remover combinação A');

    expect(screen.queryByRole('button', { name: 'OK' })).not.toBeOnTheScreen();
  });

  it('keeps the bars and the sentence in agreement with the kilograms shown', async () => {
    await renderSection();

    // 0,1 kg and 0,4 kg of work: both cards read "0 kg" and the sentence says they are equal.
    await type('reps', 'A', '1');
    await type('load', 'A', '0', 'Vírgula', '1');
    await type('reps', 'B', '1');
    await type('load', 'B', '0', 'Vírgula', '4');

    expect(screen.getByLabelText('Combinação A, 0 kg de trabalho')).toBeOnTheScreen();
    expect(screen.getByLabelText('Combinação B, 0 kg de trabalho')).toBeOnTheScreen();
    expect(screen.getByText('As combinações geram o mesmo trabalho.')).toBeOnTheScreen();
    expect(barWidth('A')).toBe(barWidth('B'));
  });

  it('does not announce the bar and gives the card one reading', async () => {
    await renderSection();

    expect(screen.getByTestId('combination-bar-A', HIDDEN).parent).toHaveProp(
      'importantForAccessibility',
      'no-hide-descendants',
    );
    expect(screen.getByLabelText('Combinação A, 500 kg de trabalho')).toHaveProp(
      'accessible',
      true,
    );
  });

  it('excludes timed exercises from the picker', async () => {
    const db = seededDb();
    const { id: plank } = saveExercise(db, {
      name: 'Prancha',
      group: { id: listExercises(db)[0]?.group.id ?? '' },
      measure: 'time',
    });
    await renderSection(db);

    await press('Usar a última sessão de um exercício');

    // It is titled "Escolher exercício", and the excluded row says why it cannot be chosen.
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/pick-exercise',
      params: {
        mode: 'single',
        title: 'Escolher exercício',
        excludedNote: 'medido por tempo',
        exclude: plank,
      },
    });
  });

  it('fills combination A from the last session of the chosen exercise, with its caption', async () => {
    const { db, id } = dbWithRemada();
    await renderSection(db);
    await press('Usar a última sessão de um exercício');

    await act(async () => deliverPickedIds([id]));

    expect(screen.getByText('Remada curvada com barra, 26/11')).toBeOnTheScreen();
    expect(screen.getByLabelText('Combinação A, 2.025 kg de trabalho')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Séries da combinação A, 3, toque para digitar' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Repetições da combinação A, 10, toque para digitar' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Carga da combinação A, 67,5 kg, toque para digitar' }),
    ).toBeOnTheScreen();
    // B is as it was.
    expect(screen.getByLabelText('Combinação B, 500 kg de trabalho')).toBeOnTheScreen();
  });

  it('fills combination A with the rounded average of the reps, giving the work of the workout', async () => {
    const { db, id } = dbWithUnevenRemada();
    await renderSection(db);
    await press('Usar a última sessão de um exercício');

    await act(async () => deliverPickedIds([id]));

    expect(
      screen.getByRole('button', { name: 'Repetições da combinação A, 9, toque para digitar' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Carga da combinação A, 70 kg, toque para digitar' }),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Combinação A, 1.260 kg de trabalho')).toBeOnTheScreen();
  });

  it('fills a per-side exercise with the load of one side under "Cada lado", and twice the work', async () => {
    const { db, id } = dbWithPerSideRemada();
    await renderSection(db);
    await press('Usar a última sessão de um exercício');

    await act(async () => deliverPickedIds([id]));

    expect(
      screen.getByRole('button', {
        name: 'Carga de cada lado da combinação A, 20 kg, toque para digitar',
      }),
    ).toBeOnTheScreen();
    expect(
      within(
        screen.getByRole('button', { name: /^Carga de cada lado da combinação A, / }),
      ).getByText('Cada lado'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Combinação A, 960 kg de trabalho')).toBeOnTheScreen();
    // B was not filled: it is a total load, under "Carga".
    expect(
      screen.getByRole('button', { name: 'Carga da combinação B, 50 kg, toque para digitar' }),
    ).toBeOnTheScreen();
  });

  it('keeps counting both sides after a number of a per-side combination is changed by hand', async () => {
    const { db, id } = dbWithPerSideRemada();
    await renderSection(db);
    await press('Usar a última sessão de um exercício');
    await act(async () => deliverPickedIds([id]));

    await type('reps', 'A', '1', '0');

    // 2 sets × 10 reps × 2 × 20 kg; the caption is gone, the type stays.
    expect(screen.queryByText('Remada curvada com barra, 26/11')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Combinação A, 800 kg de trabalho')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Carga de cada lado da combinação A, 20 kg, toque para digitar',
      }),
    ).toBeOnTheScreen();
  });

  it('takes the type of the next exercise filled in the same combination', async () => {
    const { db, id } = dbWithPerSideRemada();
    await renderSection(db);
    await press('Usar a última sessão de um exercício');
    await act(async () => deliverPickedIds([id]));
    setExerciseLoadType(db, id, 'total');

    await press('Usar a última sessão de um exercício');
    await act(async () => deliverPickedIds([id]));

    // The sets were recorded a side, and the exercise is a total now: 20 kg a side is 40 kg.
    expect(
      screen.getByRole('button', { name: 'Carga da combinação A, 40 kg, toque para digitar' }),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Combinação A, 960 kg de trabalho')).toBeOnTheScreen();
  });

  it('clears the caption when a field is changed by hand', async () => {
    const { db, id } = dbWithRemada();
    await renderSection(db);
    await press('Usar a última sessão de um exercício');
    await act(async () => deliverPickedIds([id]));

    await type('sets', 'A', '2');

    expect(screen.queryByText('Remada curvada com barra, 26/11')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Combinação A, 1.350 kg de trabalho')).toBeOnTheScreen();
  });

  it('reads the pick once: a second delivery, or showing the section again, reads nothing', async () => {
    const { db, id } = dbWithRemada();
    const read = jest.spyOn(analysisQueries, 'getLastRepsSession');
    const { unmount } = await renderWithProviders(<SimulatorSection />, { db });
    await press('Usar a última sessão de um exercício');

    await act(async () => deliverPickedIds([id]));
    await act(async () => deliverPickedIds([id]));
    expect(read).toHaveBeenCalledTimes(1);

    await unmount();
    await renderWithProviders(<SimulatorSection />, { db });
    expect(read).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Remada curvada com barra, 26/11')).toBeOnTheScreen();
  });

  it('warns and changes nothing when the exercise was never done by reps', async () => {
    const db = seededDb();
    await renderSection(db);
    await press('Usar a última sessão de um exercício');

    await act(async () => deliverPickedIds([exerciseId(db, 'Remada curvada com barra')]));

    expect(await screen.findByText('Este exercício ainda não foi feito.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Combinação A, 500 kg de trabalho')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Séries da combinação A, 1, toque para digitar' }),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/, \d\d\/\d\d$/)).not.toBeOnTheScreen();
  });

  it('reports a failed read and changes nothing', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { db, id } = dbWithRemada();
    jest.spyOn(analysisQueries, 'getLastRepsSession').mockImplementation(() => {
      throw new Error('disk full');
    });
    await renderSection(db);
    await press('Usar a última sessão de um exercício');

    await act(async () => deliverPickedIds([id]));

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(listErrors(db)[0]).toMatchObject({
      message: 'disk full',
      screen: 'Análises',
      action: 'carregar última sessão',
    });
    expect(screen.getByLabelText('Combinação A, 500 kg de trabalho')).toBeOnTheScreen();
  });

  it('keeps the combinations after the section is mounted again', async () => {
    const { unmount } = await renderWithProviders(<SimulatorSection />);
    await type('reps', 'A', '1', '5');
    await press('Adicionar combinação');
    await unmount();

    await renderWithProviders(<SimulatorSection />);

    expect(screen.getByLabelText('Combinação A, 750 kg de trabalho')).toBeOnTheScreen();
    expect(screen.getByLabelText('Combinação C, 500 kg de trabalho')).toBeOnTheScreen();
  });
});
