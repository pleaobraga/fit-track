import {
  ALL_ROUTINES,
  historyOf,
  lastWithWatch,
  noWatchText,
  onlyOnWatch,
  onlyOnWatchText,
  onlyOnWatchTitle,
  routineChips,
  watchWorkoutWhen,
  zoneMinutes,
  type WatchActivity,
} from './workoutNumbers';

const DAY = 24 * 3_600_000;
const D1 = new Date(2026, 11, 1, 7, 0).getTime();

function activity(index: number, routine: 'a' | 'b' | null): WatchActivity {
  const startedAt = D1 + index * DAY;
  const date = `2026-12-${String(index + 1).padStart(2, '0')}`;
  return {
    id: `act-${index}`,
    startedAt,
    endedAt: startedAt + 61 * 60_000,
    durationSeconds: 61 * 60,
    calories: 400 + index,
    averageHr: 100 + index,
    maxHr: 150,
    zone1Seconds: 360,
    zone2Seconds: 840,
    zone3Seconds: 1320,
    zone4Seconds: 900,
    zone5Seconds: 240,
    workout:
      routine === null
        ? null
        : {
            id: `w-${index}`,
            routineId: routine,
            routineName: routine === 'a' ? 'Ficha A' : 'Ficha B',
            variationIndex: 0,
            variationLabel: routine === 'a' ? 'A' : 'B',
            variationCount: 1,
            date,
          },
  };
}

// Newest first, as the query gives them: 12 activities, the 6th only on the watch.
const list = Array.from({ length: 12 }, (_, i) =>
  activity(11 - i, 11 - i === 5 ? null : i % 2 ? 'a' : 'b'),
);

describe('workoutNumbers', () => {
  it('gives the minutes of each zone', () => {
    expect(zoneMinutes(activity(0, 'a'))).toEqual([6, 14, 22, 15, 4]);
    expect(
      zoneMinutes({
        ...activity(0, 'a'),
        zone1Seconds: null,
        zone2Seconds: null,
        zone3Seconds: null,
        zone4Seconds: null,
        zone5Seconds: null,
      }),
    ).toBeNull();
  });

  it('takes the last 8 workouts of a chip, oldest first, never an unlinked activity', () => {
    const all = historyOf(list, ALL_ROUTINES);
    expect(all).toHaveLength(8);
    expect(all.map((point) => point.workoutId)).not.toContain('w-5');
    expect(all[all.length - 1]?.workoutId).toBe('w-11');
    expect(all[0]?.label).toBe('04/12');
    const onlyA = historyOf(list, 'a');
    expect(
      onlyA.every(
        (point) => list.find((a) => a.workout?.id === point.workoutId)?.workout?.routineId === 'a',
      ),
    ).toBe(true);
  });

  it('makes chips only for routines with workouts with the watch', () => {
    expect(routineChips([activity(0, 'b'), activity(1, null), activity(2, 'a')])).toEqual([
      { key: 'a', label: 'Ficha A' },
      { key: 'b', label: 'Ficha B' },
    ]);
    expect(routineChips([activity(1, null)])).toEqual([]);
  });

  it('describes the last workout with the watch', () => {
    const last = lastWithWatch([activity(7, null), activity(6, 'b')]);
    expect(last?.id).toBe('act-6');
    expect(watchWorkoutWhen(last!)).toBe('seg, 07/12 · 61 min');
  });

  it('writes the notice of a workout with no activity, with the time range', () => {
    const now = new Date(2026, 11, 10, 9, 0).getTime();
    const workout = {
      routineName: 'Ficha A',
      variationIndex: 0,
      variationLabel: 'A',
      variationCount: 1,
      date: '2026-12-10',
      startedAt: new Date(2026, 11, 10, 7, 10).getTime(),
      endedAt: new Date(2026, 11, 10, 8, 5).getTime(),
    };
    expect(noWatchText(workout, now)).toBe(
      'O treino de hoje, Ficha A (07:10 – 08:05), não tem atividade no relógio. Os números dele ficam de fora.',
    );
  });

  it('lists what is only on the watch', () => {
    const lonely = activity(5, null);
    expect(onlyOnWatch(list, D1)).toEqual([lonely]);
    expect(onlyOnWatch(list, D1 + 6 * DAY)).toEqual([]);
    expect(onlyOnWatchTitle(lonely)).toBe('Musculação · dom, 06/12');
    expect(onlyOnWatchText(lonely)).toBe(
      'Uma atividade de musculação no relógio, 61 min, sem treino no app nesse horário. Não entra nas médias.',
    );
  });
});
