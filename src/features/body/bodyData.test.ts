import { upsertActivities, writeLinks } from '@/db/repositories/garmin';
import { createTestDb } from '@/db/testing/createTestDb';
import { activityRow, insertWorkout } from '@/db/testing/garmin';

import { getBodyData } from './bodyData';

const H = 3_600_000;
const START = new Date(2026, 11, 10, 7, 10).getTime();
const END = new Date(2026, 11, 10, 8, 5).getTime();

describe('getBodyData', () => {
  it('waits for the watch for a day after a workout, then says it has no activity', () => {
    const db = createTestDb();
    insertWorkout(db, { id: 'w1', date: '2026-12-10', startedAt: START, endedAt: END });
    expect(getBodyData(db, END + H).noWatch).toBeNull();
    expect(getBodyData(db, END + 25 * H).noWatch).toBe(
      'O treino de ontem, Ficha A (07:10 – 08:05), não tem atividade no relógio. Os números dele ficam de fora.',
    );
  });

  it('gives the last workout with the watch and what is only on the watch', () => {
    const db = createTestDb();
    insertWorkout(db, { id: 'w1', date: '2026-12-10', startedAt: START, endedAt: END });
    upsertActivities(db, [
      activityRow('a1', START, END),
      activityRow('a2', START - 26 * H, START - 25 * H),
      activityRow('run', START - 5 * H, START - 4 * H, 'running'),
    ]);
    writeLinks(db, new Map([['a1', 'w1']]));
    const data = getBodyData(db, END + H);
    expect(data.noWatch).toBeNull();
    expect(data.lastWorkout?.id).toBe('a1');
    expect(data.onlyOnWatch.map((activity) => activity.id)).toEqual([]);
    expect(data.activities.map((activity) => activity.id)).toEqual(['a1']);
  });
});
