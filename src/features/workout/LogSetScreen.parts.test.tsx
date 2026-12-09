import { fireEvent, screen } from '@testing-library/react-native';

import { getWorkout } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { applyParts } from '@/domain/techniques/ops';
import type { PartsKind } from '@/domain/techniques/types';
import { exerciseDraft, saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { colors } from '@/theme/tokens';
import { startTestWorkout } from '@/testing/workoutFixtures';

import LogSetScreen from './LogSetScreen';
import { ACTION_CHANGE_GUARD_MS, footClock } from './LogSetFoot';
import { cooldownClock, resetWriteCooldownForTests, WRITE_COOLDOWN_MS } from './writeCooldown';

const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockParams: { id?: string; position?: string } = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({
      back: mockBack,
      replace: mockReplace,
      push: jest.fn(),
      dismissAll: jest.fn(),
    }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

let clock: jest.SpyInstance<number, []>;
let footTime: jest.SpyInstance<number, []>;
beforeEach(() => {
  resetWriteCooldownForTests();
  let tick = 0;
  clock = jest
    .spyOn(cooldownClock, 'now')
    .mockImplementation(() => (tick += 2 * WRITE_COOLDOWN_MS));
  let footTick = 0;
  footTime = jest
    .spyOn(footClock, 'now')
    .mockImplementation(() => (footTick += 2 * ACTION_CHANGE_GUARD_MS));
  mockBack.mockReset();
  mockReplace.mockReset();
});
afterEach(() => {
  clock.mockRestore();
  footTime.mockRestore();
});

/** "Agachamento livre" with one work set in parts, only the first part planned (60 kg × 10). */
function fixture(kind: PartsKind): { db: Db; workoutId: string } {
  const db = seededDb();
  const technique = applyParts(null, kind, {
    plannedLoadGrams: 60000,
    plannedReps: 10,
    loadGrams: null,
    reps: null,
  });
  const routineId = saveTestRoutine(db, {
    variations: [
      {
        exercises: [
          exerciseDraft(db, 'Agachamento livre', [
            { kind: 'work', loadGrams: 60000, reps: 10, technique },
          ]),
        ],
      },
    ],
  });
  return { db, workoutId: startTestWorkout(db, { routineId }) };
}

async function renderAt(db: Db, workoutId: string) {
  mockParams = { id: workoutId, position: '0' };
  return renderWithProviders(<LogSetScreen />, { db });
}

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

describe('LogSetScreen with a part that has no number to show (mockup 240 · Tela 2)', () => {
  it('asks for the repetitions in the foot, and concludes the part once they are typed', async () => {
    const { db, workoutId } = fixture('rest_pause');
    await renderAt(db, workoutId);
    await press('Concluir 1ª parte');
    await press('Pular a pausa');

    const foot = screen.getByRole('button', { name: 'Digitar as repetições' });
    expect(foot).toBeEnabled();
    expect(screen.getByTestId('foot-icon-keyboard', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('toque para digitar')).toBeOnTheScreen();
    expect(screen.getByTestId('reps-column')).toHaveStyle({ borderColor: colors.workSet });

    await press('Digitar as repetições');
    await press('6');
    await press('OK');

    expect(screen.getByRole('button', { name: 'Concluir 2ª parte' })).toBeEnabled();
    expect(screen.queryByText('toque para digitar')).not.toBeOnTheScreen();
    expect(screen.getByTestId('reps-column')).toHaveStyle({ borderColor: colors.line1 });
  });

  it('asks for the load first in a part whose load changes (drop set)', async () => {
    const { db, workoutId } = fixture('drop_set');
    await renderAt(db, workoutId);
    await press('Concluir 1ª parte');
    expect(screen.getByRole('button', { name: 'Digitar a carga' })).toBeEnabled();
    await press('Digitar a carga');
    expect(screen.getByRole('button', { name: 'OK' })).toBeOnTheScreen();
  });

  it('keeps "Concluir 1ª parte" on a part with its numbers', async () => {
    const { db, workoutId } = fixture('rest_pause');
    await renderAt(db, workoutId);
    expect(screen.getByRole('button', { name: 'Concluir 1ª parte' })).toBeEnabled();
    expect(screen.queryByText('toque para digitar')).not.toBeOnTheScreen();
  });
});

describe('LogSetScreen: a part with 0 repetitions (mockup 243 · opção 1)', () => {
  it('takes 0 on the pad from the second part on, with the hint', async () => {
    const { db, workoutId } = fixture('rest_pause');
    await renderAt(db, workoutId);
    await press('Concluir 1ª parte');
    await press('Pular a pausa');
    await press('Digitar as repetições');
    await press('0');
    expect(screen.getByRole('button', { name: 'OK' })).toBeEnabled();
    expect(screen.getByText('0 encerra a série nesta parte')).toBeOnTheScreen();
  });

  it('refuses 0 on the first part, with no hint', async () => {
    const { db, workoutId } = fixture('rest_pause');
    await renderAt(db, workoutId);
    await fireEvent.press(screen.getByTestId('reps-value'));
    await press('0');
    expect(screen.getByRole('button', { name: 'OK' })).toBeDisabled();
    expect(screen.queryByText('0 encerra a série nesta parte')).not.toBeOnTheScreen();
  });
});

describe('LogSetScreen: "Encerrar a série" (mockup 243 · Tela 3)', () => {
  it('ends the set from the foot with 0 on a part before the last, keeping that part', async () => {
    const { db, workoutId } = fixture('rest_pause');
    await renderAt(db, workoutId);
    await press('Concluir 1ª parte');
    await press('Pular a pausa');
    await press('Digitar as repetições');
    await press('0');
    await press('OK');

    expect(screen.getByText('encerra a série')).toBeOnTheScreen();
    await press('Encerrar a série, sem a 3ª parte');

    const set = getWorkout(db, workoutId)!.exercises[0]!.sets[0]!;
    expect(set.completedAt).not.toBeNull();
    expect(set.technique?.parts?.items.map((part) => part.reps)).toEqual([10, 0]);
  });

  it('keeps "Concluir série" with 0 on the last part', async () => {
    const { db, workoutId } = fixture('rest_pause');
    await renderAt(db, workoutId);
    await press('Concluir 1ª parte');
    await press('Pular a pausa');
    await press('Digitar as repetições');
    await press('5');
    await press('OK');
    await press('Concluir 2ª parte');
    await press('Pular a pausa');
    await press('Digitar as repetições');
    await press('0');
    await press('OK');
    expect(screen.getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
  });
});

describe('LogSetScreen: the card tightens only when it does not fit (mockup 248 · opção 1)', () => {
  async function overflow(contentHeight: number) {
    await fireEvent(screen.getByTestId('log-set-scroll'), 'layout', {
      nativeEvent: { layout: { width: 360, height: 500, x: 0, y: 0 } },
    });
    await fireEvent(screen.getByTestId('log-set-scroll'), 'contentSizeChange', 360, contentHeight);
  }

  it('keeps the gaps of a set in parts that fits', async () => {
    const { db, workoutId } = fixture('rest_pause');
    await renderAt(db, workoutId);
    await overflow(480);
    expect(screen.getByTestId('log-set-bar')).toHaveStyle({ marginBottom: 16 });
    expect(screen.getByTestId('set-card')).toHaveStyle({ gap: 10 });
  });

  it('tightens the gaps of a set in parts that does not fit: 12 dp above the card, 8 in it', async () => {
    const { db, workoutId } = fixture('rest_pause');
    await renderAt(db, workoutId);
    await overflow(520);
    expect(screen.getByTestId('log-set-bar')).toHaveStyle({ marginBottom: 0 });
    expect(screen.getByTestId('set-card-container')).toHaveStyle({ marginTop: 12 });
    expect(screen.getByTestId('set-card')).toHaveStyle({ gap: 8 });
  });

  it('never tightens a plain set', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db, {
      variations: [
        {
          exercises: [
            exerciseDraft(db, 'Agachamento livre', [{ kind: 'work', loadGrams: 60000, reps: 10 }]),
          ],
        },
      ],
    });
    await renderAt(db, startTestWorkout(db, { routineId }));
    await overflow(700);
    expect(screen.getByTestId('log-set-bar')).toHaveStyle({ marginBottom: 16 });
    expect(screen.getByTestId('set-card')).toHaveStyle({ gap: 10 });
  });
});

describe('LogSetScreen: the ways open "Execução" (mockup 254 · opção 1)', () => {
  it('opens the technique sheet on the ways tab from the technique line', async () => {
    const db = seededDb();
    const technique = {
      ...applyParts(null, 'rest_pause', {
        plannedLoadGrams: 60000,
        plannedReps: 10,
        loadGrams: null,
        reps: null,
      }),
      ways: [{ kind: 'peak' as const, seconds: 2 }],
    };
    const routineId = saveTestRoutine(db, {
      variations: [
        {
          exercises: [
            exerciseDraft(db, 'Agachamento livre', [
              { kind: 'work', loadGrams: 60000, reps: 10, technique },
            ]),
          ],
        },
      ],
    });
    await renderAt(db, startTestWorkout(db, { routineId }));
    await press('Execução: pico de contração 2 s');
    expect(screen.getByRole('checkbox', { name: 'Super lenta' })).toBeOnTheScreen();
  });
});

describe('LogSetScreen: "Trocar para aquecimento?" (mockup 252 · opção 1)', () => {
  const warmup = () => fireEvent.press(screen.getByRole('radio', { name: 'Aquecimento' }));

  it('asks before a set with a done part becomes a warm-up, and "Cancelar" keeps it', async () => {
    const { db, workoutId } = fixture('rest_pause');
    await renderAt(db, workoutId);
    await press('Concluir 1ª parte');
    await press('Pular a pausa');
    await warmup();
    expect(screen.getByText('Trocar para aquecimento?')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Aquecimento não tem técnica. O rest-pause e a 1 parte já feita saem desta série.',
      ),
    ).toBeOnTheScreen();
    await press('Cancelar');
    expect(screen.getByRole('radio', { name: 'Trabalho' })).toBeChecked();
    expect(screen.getByTestId('technique-line')).toBeOnTheScreen();
  });

  it('switches after "Trocar"', async () => {
    const { db, workoutId } = fixture('rest_pause');
    await renderAt(db, workoutId);
    await press('Concluir 1ª parte');
    await press('Pular a pausa');
    await warmup();
    await press('Trocar');
    expect(screen.getByRole('radio', { name: 'Aquecimento' })).toBeChecked();
  });

  it('switches with no question when no part is done', async () => {
    const { db, workoutId } = fixture('rest_pause');
    await renderAt(db, workoutId);
    await warmup();
    expect(screen.queryByText('Trocar para aquecimento?')).not.toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Aquecimento' })).toBeChecked();
  });
});

describe('LogSetScreen: the typing screen names the part (mockup 256 · Tela 2)', () => {
  it('says the part in the title of the repetitions and of the load', async () => {
    const { db, workoutId } = fixture('drop_set');
    await renderAt(db, workoutId);
    await press('Concluir 1ª parte');
    await fireEvent.press(screen.getByTestId('reps-value'));
    expect(screen.getByText('Repetições · 1ª série · 2ª parte')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar sem guardar' }));
    await fireEvent.press(screen.getByTestId('load-value'));
    expect(screen.getByText('Carga · 1ª série · 2ª parte')).toBeOnTheScreen();
  });

  it('keeps the title of a plain set', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db, {
      variations: [
        {
          exercises: [
            exerciseDraft(db, 'Agachamento livre', [{ kind: 'work', loadGrams: 60000, reps: 10 }]),
          ],
        },
      ],
    });
    await renderAt(db, startTestWorkout(db, { routineId }));
    await fireEvent.press(screen.getByTestId('reps-value'));
    expect(screen.getByText('Repetições · 1ª série')).toBeOnTheScreen();
  });
});
