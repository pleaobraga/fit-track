import { fireEvent, screen } from '@testing-library/react-native';

import { measureLines } from '@/testing/cutText';

import { completeSet, getWorkout } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { exerciseDraft, saveTestRoutine, seededDb, workSet } from '@/testing/routineFixtures';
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

/** A bi-set of "Agachamento livre" and "Cadeira extensora", 2 work sets each, then "Voador" alone. */
function fixture(): { db: Db; workoutId: string } {
  const db = seededDb();
  const group = { key: 1, kind: 'bi_set' as const };
  const routineId = saveTestRoutine(db, {
    variations: [
      {
        exercises: [
          { ...exerciseDraft(db, 'Agachamento livre', [workSet, workSet]), group },
          { ...exerciseDraft(db, 'Cadeira extensora', [workSet, workSet]), group },
          exerciseDraft(db, 'Voador', [workSet]),
        ],
      },
    ],
  });
  return { db, workoutId: startTestWorkout(db, { routineId }) };
}

async function renderAt(db: Db, workoutId: string, position: number) {
  mockParams = { id: workoutId, position: String(position) };
  return renderWithProviders(<LogSetScreen />, { db });
}

describe('LogSetScreen inside a group', () => {
  it('shows the group tag and the short count, and says what comes next in the foot', async () => {
    const { db, workoutId } = fixture();
    await renderAt(db, workoutId, 0);
    expect(screen.getByText('Bi-set · 1 de 2')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Concluir série, a seguir: Cadeira extensora' }),
    ).toBeOnTheScreen();
  });

  it('goes to the next exercise of the round by itself once a set is done', async () => {
    const { db, workoutId } = fixture();
    await renderAt(db, workoutId, 0);
    await fireEvent.press(screen.getByRole('button', { name: /^Concluir série/ }));
    expect(mockReplace).toHaveBeenCalledWith(`/workout/${workoutId}/exercise/1`);
  });

  it('says the end of the round on the second member', async () => {
    const { db, workoutId } = fixture();
    const first = getWorkout(db, workoutId)!.exercises[0]!.sets[0]!;
    completeSet(db, first.id, { kind: 'work', loadGrams: 20_000, reps: 10 });
    await renderAt(db, workoutId, 1);
    expect(
      screen.getByRole('button', {
        name: 'Concluir série, fim da volta 1 de 2 · a seguir: Agachamento livre',
      }),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: /^Concluir série/ }));
    expect(mockReplace).toHaveBeenCalledWith(`/workout/${workoutId}/exercise/0`);
  });

  it('stays after the last set of the group', async () => {
    const { db, workoutId } = fixture();
    const sets = getWorkout(db, workoutId)!
      .exercises.slice(0, 2)
      .flatMap((e) => e.sets);
    for (const set of sets.slice(0, 3)) {
      completeSet(db, set.id, { kind: 'work', loadGrams: 20_000, reps: 10 });
    }
    await renderAt(db, workoutId, 1);
    expect(screen.getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Concluir série' }));
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('opens the round on the tag and separates the group today', async () => {
    const { db, workoutId } = fixture();
    await renderAt(db, workoutId, 0);
    await fireEvent.press(screen.getByTestId('group-tag'));
    expect(screen.getByText('Bi-set · volta 1 de 2')).toBeOnTheScreen();
    expect(screen.getByText('agora')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Separar só neste treino' }));
    expect(getWorkout(db, workoutId)!.exercises.every((e) => (e.group ?? null) === null)).toBe(
      true,
    );
    expect(screen.queryByText('Bi-set · 1 de 2')).not.toBeOnTheScreen();
  });

  it('looks as today outside a group', async () => {
    const { db, workoutId } = fixture();
    await renderAt(db, workoutId, 2);
    expect(screen.queryByTestId('group-tag')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Concluir série' })).toBeOnTheScreen();
  });
});

describe('LogSetScreen: a cut muscle tag inside a group (audit B8, rule 223)', () => {
  it('opens the whole text on a tap when the tag is cut', async () => {
    const { db, workoutId } = fixture();
    await renderAt(db, workoutId, 0);
    await measureLines('log-set-muscle-tag-measure', 2);
    await fireEvent.press(screen.getByTestId('log-set-muscle-tag'));
    expect(screen.getByText('EXERCÍCIO')).toBeOnTheScreen();
  });

  it('does nothing when the tag is whole', async () => {
    const { db, workoutId } = fixture();
    await renderAt(db, workoutId, 0);
    await measureLines('log-set-muscle-tag-measure', 1);
    await fireEvent.press(screen.getByTestId('log-set-muscle-tag'));
    expect(screen.queryByText('EXERCÍCIO')).not.toBeOnTheScreen();
  });
});
