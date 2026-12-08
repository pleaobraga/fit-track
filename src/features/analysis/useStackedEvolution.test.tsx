import { act } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ALL_PLACES_KEY } from '@/domain/analysis/placeFilter';
import type { SliceWorkout } from '@/domain/analysis/slices';
import { listErrors } from '@/errors/errorLog';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { seededDb } from '@/testing/routineFixtures';
import { resetScreenFocus } from '@/testing/screenFocus';
import { FICHA_B, FICHA_B_AT_CENTRO } from '@/testing/stackedFixtures';

import { notifyWorkoutsChanged } from '../workout/useWorkout';
import {
  useStackedEvolution,
  type StackedEvolution,
  type StackedRead,
} from './useStackedEvolution';

jest.mock('expo-router', () => ({
  useFocusEffect:
    jest.requireActual<typeof import('@/testing/screenFocus')>('@/testing/screenFocus')
      .useFocusEffect,
}));

const renders: StackedEvolution<string>[] = [];

function latest(): StackedEvolution<string> {
  const last = renders[renders.length - 1];
  if (!last) throw new Error('The hook has not rendered');
  return last;
}

type ProbeProps = {
  read: () => StackedRead<string>;
  initialPlace?: string | null;
  from?: string | null;
};

function Probe({ read, initialPlace = null, from = null }: ProbeProps) {
  const evolution = useStackedEvolution(read, {
    by: 'group',
    initialPlace,
    initialWorkoutId: from,
    today: '2026-12-01',
    errorScreen: 'Evolução da ficha',
  });
  renders.push(evolution);
  return <Text>{evolution.subject ?? 'none'}</Text>;
}

const EVERY = [FICHA_B_AT_CENTRO, ...FICHA_B];
const reading =
  (sessions: SliceWorkout[] = EVERY): (() => StackedRead<string>) =>
  () => ({ subject: 'Ficha B', sessions });
const ids = () => latest().points.map((point) => point.workoutId);

beforeEach(() => {
  renders.length = 0;
  resetScreenFocus();
});

afterEach(() => jest.restoreAllMocks());

describe('useStackedEvolution', () => {
  it('opens on three months, at the place of the workout it came from, with that workout selected', async () => {
    await renderWithProviders(<Probe read={reading()} initialPlace="none" from="w-2026-11-18" />, {
      db: seededDb(),
    });
    const evolution = latest();
    expect(evolution.subject).toBe('Ficha B');
    expect(evolution.failed).toBe(false);
    expect(evolution.period).toBe('3m');
    expect(evolution.places.map((choice) => choice.label)).toEqual([
      'Sem local',
      'Academia Centro',
      'Todos',
    ]);
    expect(evolution.place).toBe('none');
    expect(ids()).toEqual(['w-2026-11-03', 'w-2026-11-10', 'w-2026-11-18', 'w-2026-11-24']);
    expect(evolution.selectedId).toBe('w-2026-11-18');
    expect(evolution.order.map((key) => key.label)).toEqual(['Costas', 'Bíceps']);
  });

  it('starts at the newest place and workout when what it was given is not there', async () => {
    await renderWithProviders(<Probe read={reading()} initialPlace="p-gone" from="w-gone" />, {
      db: seededDb(),
    });
    expect(latest().place).toBe('none');
    expect(latest().selectedId).toBe('w-2026-11-24');
  });

  it('follows the place chosen, and keeps it on a new period only while it is offered', async () => {
    await renderWithProviders(<Probe read={reading()} />, { db: seededDb() });
    await act(async () => latest().setPlace('p-centro'));
    expect(ids()).toEqual(['w-2026-10-27']);
    expect(latest().selectedId).toBe('w-2026-10-27');
    await act(async () => latest().setPeriod('6m'));
    expect(latest().place).toBe('p-centro');
    // A month back from 01/12 holds only workouts without place: no row, every workout.
    await act(async () => latest().setPeriod('1m'));
    expect(latest().places).toEqual([]);
    expect(latest().place).toBe(ALL_PLACES_KEY);
    expect(ids()).toEqual(['w-2026-11-03', 'w-2026-11-10', 'w-2026-11-18', 'w-2026-11-24']);
  });

  it('clears the selection and goes back to the newest on a new choice', async () => {
    await renderWithProviders(<Probe read={reading()} from="w-2026-11-10" />, { db: seededDb() });
    await act(async () => latest().select(null));
    expect(latest().selectedId).toBeNull();
    await act(async () => latest().setPeriod('6m'));
    expect(latest().selectedId).toBe('w-2026-11-24');
  });

  it('reads again when the workouts change', async () => {
    let sessions = FICHA_B.slice(0, 2);
    await renderWithProviders(<Probe read={() => ({ subject: 'Ficha B', sessions })} />, {
      db: seededDb(),
    });
    expect(ids()).toHaveLength(2);
    sessions = FICHA_B;
    await act(async () => notifyWorkoutsChanged());
    expect(ids()).toHaveLength(4);
  });

  it('reports a failed read once and has nothing to show', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const read = () => {
      throw new Error('disk full');
    };
    const db = seededDb();
    await renderWithProviders(<Probe read={read} />, { db });
    expect(latest().failed).toBe(true);
    expect(latest().subject).toBeNull();
    expect(latest().points).toEqual([]);
    const errors = listErrors(db);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ message: 'disk full', screen: 'Evolução da ficha' });
    // Choosing does not read again, so it does not report again either.
    await act(async () => latest().setPeriod('1m'));
    expect(listErrors(db)).toHaveLength(1);
  });
});
