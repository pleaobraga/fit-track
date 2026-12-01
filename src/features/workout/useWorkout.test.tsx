import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { DbProvider } from '@/db/DbProvider';
import { completeSet } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

import { notifyWorkoutsChanged, useWorkout } from './useWorkout';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return { useFocusEffect: (effect: () => void) => useEffect(effect, [effect]) };
});

function wrapperFor(db: Db) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <DbProvider db={db}>{children}</DbProvider>;
  };
}

describe('useWorkout', () => {
  it('reads the workout, and again when told the workouts changed', async () => {
    const db = seededDb();
    const id = startTestWorkout(db);
    const { result } = await renderHook(() => useWorkout(id), { wrapper: wrapperFor(db) });
    const firstSet = result.current.workout?.exercises[0]?.sets[0];
    if (!firstSet) throw new Error('No set');
    expect(firstSet.completedAt).toBeNull();

    completeSet(db, firstSet.id, { kind: firstSet.kind, loadGrams: 20_000, reps: 12 });
    await act(async () => notifyWorkoutsChanged());

    expect(result.current.workout?.exercises[0]?.sets[0]?.completedAt).not.toBeNull();
  });

  it('gives null for a workout that does not exist', async () => {
    const { result } = await renderHook(() => useWorkout('missing'), {
      wrapper: wrapperFor(seededDb()),
    });

    expect(result.current.workout).toBeNull();
  });
});
