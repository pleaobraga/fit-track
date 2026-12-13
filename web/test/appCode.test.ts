import { describe, expect, it } from 'vitest';

import { getWorkoutAnalysis } from '@/db/repositories/analysisQueries';
import { finishTestWorkout } from '@/testing/analysisFixtures';

import { createAppDatabase, sqlJs, wrap } from './appDatabase';

describe("the app's database code in the site", () => {
  it('reads a workout from a copy of the database with the app repositories', () => {
    const { client, db } = createAppDatabase();
    const id = finishTestWorkout(db, {
      start: new Date(2026, 10, 3, 18),
      done: [
        {
          exercise: 'Leg press 45°',
          sets: [
            { kind: 'work', loadGrams: 100000, reps: 10 },
            { kind: 'work', loadGrams: 110000, reps: 8 },
          ],
        },
      ],
    });

    const copy = new sqlJs.Database(client.export());
    const analysis = getWorkoutAnalysis(wrap(copy), id);

    expect(analysis?.workout.id).toBe(id);
    // One of the four exercises of the test routine was done.
    expect(analysis?.workout.status).toBe('incomplete');
    expect(analysis?.work).toBe(1880000);
  });
});
