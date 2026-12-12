import { finishTestWorkout } from '@/testing/analysisFixtures';
import { saveTestRoutine } from '@/testing/routineFixtures';

import { createAppDatabase, markIdentity } from './appDatabase';

const leg = (loadGrams: number, reps = 10) => ({
  exercise: 'Leg press 45°',
  sets: [
    { kind: 'warmup' as const, loadGrams: 60000, reps: 12 },
    { kind: 'work' as const, loadGrams, reps },
  ],
});

/**
 * The copy of an invented phone: two workouts of the test routine, Thursday 3/12 and Wednesday
 * 9/12/2026, the second one heavier.
 */
export function fixtureCopy(identity: string): Uint8Array {
  const { client, db } = createAppDatabase();
  const routineId = saveTestRoutine(db);
  finishTestWorkout(db, { routineId, start: new Date(2026, 11, 3, 18), done: [leg(100000)] });
  finishTestWorkout(db, { routineId, start: new Date(2026, 11, 9, 18), done: [leg(120000)] });
  markIdentity(db, identity);
  return client.export();
}
