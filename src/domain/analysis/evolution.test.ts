import {
  CHART_TITLES,
  chartMarks,
  describeChange,
  spokenChange,
  spokenMax,
  spokenSetsLine,
  spokenTotal,
  evolutionPoints,
  formatMax,
  formatTotal,
  heaviestSet,
  longestSet,
  measuresIn,
  positionChanges,
  inTotal,
  setLine,
  setsLine,
  setsSeparator,
  type EvolutionPoint,
  type ExerciseSession,
  type SessionSet,
} from './evolution';
import { bench, repsSet } from './testing/benchSessions';

function timeSet(
  completedAt: number,
  seconds: number,
  loadGrams = 0,
  kind: SessionSet['kind'] = 'work',
): SessionSet {
  return { kind, measure: 'time', loadGrams, reps: null, seconds, completedAt, loadType: 'total' };
}

function session(
  day: number,
  sets: SessionSet[],
  overrides: Partial<ExerciseSession> = {},
): ExerciseSession {
  return {
    workoutId: `w-${day}`,
    date: `2026-11-${String(day).padStart(2, '0')}`,
    startedAt: new Date(2026, 10, day, 18, 0).getTime(),
    title: 'Ficha B',
    titleParts: { name: 'Ficha B', variation: null },
    placeId: null,
    placeName: null,
    routineName: 'Ficha B',
    variationLabel: 'B',
    position: 2,
    sets,
    ...overrides,
  };
}

function pointAt(index: number, points: readonly EvolutionPoint[]): EvolutionPoint {
  const point = points[index];
  if (!point) throw new Error(`no point at ${index}`);
  return point;
}

describe('evolutionPoints by reps', () => {
  const points = evolutionPoints(bench, 'reps');

  it('gives one point per session, oldest first, with the work of each', () => {
    expect(points.map((p) => p.total / 1000)).toEqual([
      1210, 1280, 1135, 1030, 1280, 1225, 1070, 1300,
    ]);
    expect(points.map((p) => p.date)).toEqual([
      '2026-09-29',
      '2026-10-06',
      '2026-10-13',
      '2026-10-20',
      '2026-11-03',
      '2026-11-11',
      '2026-11-18',
      '2026-11-26',
    ]);
  });

  it('takes the heaviest work set and the reps of it', () => {
    expect(pointAt(7, points)).toMatchObject({
      maxValue: 75000,
      companion: 8,
      position: 1,
      title: 'Ficha A, Foco peito',
      titleParts: { name: 'Ficha A', variation: 'Foco peito' },
      workoutId: 'w-11-26',
    });
    expect(pointAt(2, points)).toMatchObject({ maxValue: 72500, companion: 6 });
  });

  it('keeps only the work sets, in order, leaving the warm-up out', () => {
    expect(pointAt(7, points).workSets).toHaveLength(2);
    expect(pointAt(7, points).workSets.every((set) => set.kind === 'work')).toBe(true);
  });

  it('carries the place of each session into its point', () => {
    const [first, second] = bench;
    if (!first || !second) throw new Error('bench has sessions');
    const points = evolutionPoints(
      [
        { ...first, placeId: 'p1', placeName: 'Smart Fit Centro' },
        { ...second, placeId: null, placeName: null },
      ],
      'reps',
    );

    expect(points.map((point) => point.placeName)).toEqual(['Smart Fit Centro', null]);
  });

  it('orders the points by date even when the sessions come in another order', () => {
    const shuffled = [...bench].reverse();
    expect(evolutionPoints(shuffled, 'reps').map((p) => p.date)).toEqual(points.map((p) => p.date));
  });

  it('leaves a warm-up-only session out of the points', () => {
    const warmupOnly = session(2, [repsSet(0, 0, 'warmup', 40, 12)]);
    const result = evolutionPoints([warmupOnly, ...bench], 'reps');
    expect(result).toHaveLength(8);
    expect(result.some((p) => p.workoutId === 'w-2')).toBe(false);
  });

  it('keeps a bodyweight session at 0 kg and 0 work', () => {
    const bodyweight = session(5, [repsSet(0, 1, 'work', 0, 12), repsSet(0, 2, 'work', 0, 10)]);
    const [only] = evolutionPoints([bodyweight], 'reps');
    expect(only).toMatchObject({ maxValue: 0, companion: 12, total: 0 });
  });
});

describe('evolutionPoints by time', () => {
  it('gives the longest set, its load and the total time of a plank', () => {
    const plank = session(10, [timeSet(1, 50), timeSet(2, 45), timeSet(3, 40, 10000)]);
    const [point] = evolutionPoints([plank], 'time');
    expect(point).toMatchObject({ maxValue: 50, companion: 0, total: 135 });
    expect(point?.workSets).toHaveLength(3);
  });

  it('uses the load of the longest set as the companion', () => {
    const plank = session(10, [timeSet(1, 45), timeSet(2, 50, 5000)]);
    expect(evolutionPoints([plank], 'time')[0]).toMatchObject({
      maxValue: 50,
      companion: 5000,
    });
  });

  it('shows a mixed session in both measures, each with its own sets', () => {
    const mixed = session(12, [
      repsSet(0, 1, 'work', 20, 10),
      timeSet(5, 30, 0),
      timeSet(6, 40, 0),
    ]);
    const byReps = evolutionPoints([mixed], 'reps');
    const byTime = evolutionPoints([mixed], 'time');
    expect(byReps[0]).toMatchObject({ maxValue: 20000, total: 200000 });
    expect(byReps[0]?.workSets).toHaveLength(1);
    expect(byTime[0]).toMatchObject({ maxValue: 40, total: 70 });
    expect(byTime[0]?.workSets).toHaveLength(2);
  });

  it('leaves a timed warm-up out of the time points', () => {
    const only = session(12, [timeSet(1, 20, 0, 'warmup')]);
    expect(evolutionPoints([only], 'time')).toEqual([]);
  });
});

describe('measuresIn', () => {
  it('lists reps before time, only the measures that have work sets', () => {
    const mixed = session(12, [timeSet(5, 30), repsSet(0, 1, 'work', 20, 10)]);
    expect(measuresIn([mixed])).toEqual(['reps', 'time']);
    expect(measuresIn(bench)).toEqual(['reps']);
    expect(measuresIn([session(3, [timeSet(1, 30)])])).toEqual(['time']);
    expect(measuresIn([])).toEqual([]);
  });
});

describe('heaviestSet and longestSet', () => {
  it('takes the heaviest load, then the most reps, then the first', () => {
    expect(
      heaviestSet([
        { loadGrams: 65000, reps: 8 },
        { loadGrams: 65000, reps: 10 },
      ]),
    ).toEqual({ loadGrams: 65000, reps: 10 });
    const first = { loadGrams: 60000, reps: 10 };
    expect(heaviestSet([first, { loadGrams: 60000, reps: 10 }])).toBe(first);
    expect(heaviestSet([])).toBeNull();
  });

  it('takes the most seconds, then the heaviest load, then the first', () => {
    expect(
      longestSet([
        { loadGrams: 0, seconds: 50 },
        { loadGrams: 5000, seconds: 50 },
      ]),
    ).toEqual({ loadGrams: 5000, seconds: 50 });
    expect(
      longestSet([
        { loadGrams: 9000, seconds: 40 },
        { loadGrams: 0, seconds: 50 },
      ]),
    ).toEqual({ loadGrams: 0, seconds: 50 });
    expect(longestSet([])).toBeNull();
  });
});

describe('positionChanges', () => {
  it('gives the previous position where it changed, within the points given', () => {
    const points = evolutionPoints(bench, 'reps');
    expect(positionChanges(points)).toEqual([null, null, null, 1, 3, null, 1, 3]);
    expect(positionChanges(points.slice(3))).toEqual([null, 3, null, 1, 3]);
    expect(positionChanges([])).toEqual([]);
  });
});

describe('describeChange', () => {
  const points = evolutionPoints(bench, 'reps');

  it('says more, with the period', () => {
    expect(describeChange(points, '3m', 'reps')).toBe('5 kg a mais em 3 meses');
  });

  it('says less, the same and since the beginning', () => {
    const lower = [pointAt(7, points), pointAt(2, points)];
    expect(describeChange(lower, '1m', 'reps')).toBe('2,5 kg a menos em 1 mês');
    const same = [pointAt(0, points), pointAt(1, points)].map((p) => ({ ...p, maxValue: 70000 }));
    expect(describeChange(same, '6m', 'reps')).toBe('mesma carga em 6 meses');
    expect(describeChange(points, 'all', 'reps')).toBe('5 kg a mais desde o início');
    expect(describeChange(same, 'all', 'reps')).toBe('mesma carga desde o início');
  });

  it('names the first record and the empty case', () => {
    expect(describeChange(points.slice(0, 1), '3m', 'reps')).toBe('primeiro registro');
    expect(describeChange([], '3m', 'reps')).toBe('');
  });

  it('compares the longest set of a timed exercise', () => {
    const earlier = evolutionPoints([session(3, [timeSet(1, 45)])], 'time');
    const later = evolutionPoints([session(10, [timeSet(1, 50), timeSet(2, 45)])], 'time');
    const both = [...earlier, ...later];
    expect(describeChange(both, '3m', 'time')).toBe('0:05 a mais em 3 meses');
    expect(describeChange([...later, ...earlier], '3m', 'time')).toBe('0:05 a menos em 3 meses');
    expect(describeChange([...earlier, ...earlier], '3m', 'time')).toBe('mesmo tempo em 3 meses');
    expect(describeChange(both, 'all', 'time')).toBe('0:05 a mais desde o início');
  });
});

describe('formatting', () => {
  it('writes the maximum by measure', () => {
    expect(formatMax(75000, 'reps')).toBe('75 kg');
    expect(formatMax(72500, 'reps')).toBe('72,5 kg');
    expect(formatMax(50, 'time')).toBe('0:50');
  });

  it('writes the total by measure', () => {
    expect(formatTotal(1300000, 'reps')).toBe('1.300 kg');
    expect(formatTotal(95, 'time')).toBe('1:35');
  });

  it('writes the sets of a session', () => {
    const points = evolutionPoints(bench, 'reps');
    expect(setsLine(pointAt(7, points).workSets)).toBe('70 × 10, 75 × 8');
    const plank = evolutionPoints([session(10, [timeSet(1, 50), timeSet(2, 45, 10000)])], 'time');
    expect(setsLine(pointAt(0, plank).workSets)).toBe('0:50 · 10 kg × 0:45');
    expect(setsLine([])).toBe('');
  });

  it('writes one set and the separator of a line by measure', () => {
    expect(setLine(timeSet(1, 60))).toBe('1:00');
    expect(setLine(timeSet(1, 45, 10000))).toBe('10 kg × 0:45');
    expect(setLine(repsSet(0, 1, 'work', 70, 10))).toBe('70 × 10');
    expect(setsSeparator([timeSet(1, 60)])).toBe(' · ');
    expect(setsSeparator([repsSet(0, 1, 'work', 70, 10)])).toBe(', ');
    expect(setsSeparator([])).toBe(', ');
  });

  it('has the chart titles of each measure', () => {
    expect(CHART_TITLES.reps).toEqual({
      max: 'Maior carga por treino',
      total: 'Trabalho por treino',
      totalPrefix: 'trabalho',
    });
    expect(CHART_TITLES.time).toEqual({
      max: 'Maior tempo por treino',
      total: 'Tempo total por treino',
      totalPrefix: 'total',
    });
  });
});

describe('chartMarks', () => {
  const points = evolutionPoints(bench, 'reps');

  it('hollows the workouts done outside the usual position', () => {
    expect(chartMarks(points, 'reps', 'max', 1)[6]).toEqual({
      value: 70000,
      hollow: true,
      label: '18/11: 70 kg',
      spoken: '18/11: 70 kg, feito em 3º, fora da posição de sempre',
    });
    expect(chartMarks(points, 'reps', 'max', 1)[7]).toEqual({
      value: 75000,
      hollow: false,
      label: '26/11: 75 kg',
      spoken: '26/11: 75 kg',
    });
  });

  it('draws the work of each workout', () => {
    expect(chartMarks(points, 'reps', 'total', 1)[7]).toMatchObject({
      value: 1300000,
      hollow: false,
      label: '26/11: 1.300 kg',
    });
    expect(chartMarks(points, 'reps', 'total', 1)[3]).toMatchObject({ hollow: true });
  });

  it('hollows nothing when there is no usual position', () => {
    expect(chartMarks(points, 'reps', 'max', null).some((mark) => mark.hollow)).toBe(false);
  });

  it('writes time marks', () => {
    const plank = evolutionPoints([session(10, [timeSet(1, 50), timeSet(2, 45)])], 'time');
    expect(chartMarks(plank, 'time', 'max', 2)[0]).toEqual({
      value: 50,
      hollow: false,
      label: '10/11: 0:50',
      spoken: '10/11: 50 s',
    });
    expect(chartMarks(plank, 'time', 'total', 2)[0]).toMatchObject({
      value: 95,
      label: '10/11: 1:35',
      spoken: '10/11: 1 min 35 s',
    });
  });

  it('says a hollow time mark in words too, not as a clock', () => {
    const plank = evolutionPoints([session(10, [timeSet(1, 50), timeSet(2, 45)])], 'time');
    expect(chartMarks(plank, 'time', 'max', 1)[0]?.spoken).toBe(
      '10/11: 50 s, feito em 2º, fora da posição de sempre',
    );
  });
});

describe('the evolution always in the total load', () => {
  const total = (kg: number, reps: number) => repsSet(0, 1, 'work', kg, reps, 'total');
  const side = (kg: number, reps: number) => repsSet(0, 1, 'work', kg, reps, 'per_side');
  const plank = (seconds: number, loadType: SessionSet['loadType']): SessionSet => ({
    ...timeSet(1, seconds),
    loadType,
  });
  const mixed = session(10, [total(40, 12), side(22.5, 10)]);

  it('chooses the heaviest load on the totals: a set recorded per side counts double', () => {
    expect(evolutionPoints([mixed], 'reps')[0]).toMatchObject({
      maxValue: 45_000,
      companion: 10,
    });
  });

  it('shows a per-side exercise as the totals: the max, the companion and the change', () => {
    const earlier = session(3, [side(20, 10)]);
    const later = session(10, [side(25, 8), side(22.5, 10)]);
    const points = evolutionPoints([earlier, later], 'reps');
    expect(points.map((point) => point.maxValue)).toEqual([40_000, 50_000]);
    expect(points[1]?.companion).toBe(8);
    expect(describeChange(points, '3m', 'reps')).toBe('10 kg a mais em 3 meses');
    expect(chartMarks(points, 'reps', 'max', null).map((mark) => mark.label)).toEqual([
      '03/11: 40 kg',
      '10/11: 50 kg',
    ]);
  });

  it('keeps a total set and a per-side set of the same exercise comparable as totals', () => {
    const [point] = evolutionPoints([session(10, [total(60, 10), side(25, 10)])], 'reps');
    expect(point?.maxValue).toBe(60_000);
    const [other] = evolutionPoints([session(10, [total(40, 10), side(25, 8)])], 'reps');
    expect(other).toMatchObject({ maxValue: 50_000, companion: 8 });
  });

  it('shows a total exercise with a set recorded per side as that set doubled', () => {
    const [point] = evolutionPoints([session(10, [side(20, 12)])], 'reps');
    expect(point?.maxValue).toBe(40_000);
  });

  it('does not cap the double at 999,9 kg: a side of 600 kg is 1.200 kg', () => {
    const [point] = evolutionPoints([session(10, [side(600, 1)])], 'reps');
    expect(point?.maxValue).toBe(1_200_000);
    expect(setsLine([side(600, 1)])).toBe('1200 × 1');
  });

  it('shows the double of an odd side exactly', () => {
    expect(setsLine([side(8.8, 10)])).toBe('17,6 × 10');
    expect(evolutionPoints([session(10, [side(8.8, 10)])], 'reps')[0]?.maxValue).toBe(17_600);
  });

  it('counts the work of each set by its own type in the total, as before', () => {
    expect(evolutionPoints([mixed], 'reps')[0]?.total).toBe(930_000);
    const perSide = session(10, [repsSet(0, 0, 'warmup', 10, 12, 'per_side'), side(20, 10)]);
    expect(evolutionPoints([perSide], 'reps')[0]?.total).toBe(400_000);
  });

  it('keeps the work sets of a point as recorded', () => {
    expect(evolutionPoints([mixed], 'reps')[0]?.workSets).toEqual(mixed.sets);
  });

  it('chooses the longest timed set by its total load in a tie', () => {
    const timed = session(10, [
      { ...plank(45, 'total'), loadGrams: 40_000 },
      { ...plank(45, 'per_side'), loadGrams: 25_000 },
    ]);
    expect(evolutionPoints([timed], 'time')[0]).toMatchObject({
      maxValue: 45,
      companion: 50_000,
    });
  });

  it('writes the sets of a workout as totals, with no mark', () => {
    expect(setsLine([total(40, 12), total(40, 10)])).toBe('40 × 12, 40 × 10');
    expect(setsLine([side(14, 10), side(14, 10)])).toBe('28 × 10, 28 × 10');
    expect(setsLine([side(20, 12), total(40, 10)])).toBe('40 × 12, 40 × 10');
    expect(setsLine([total(35, 12)])).toBe('35 × 12');
    expect(setsLine([plank(45, 'total'), plank(40, 'total')])).toBe('0:45 · 0:40');
    expect(setsLine([{ ...plank(45, 'per_side'), loadGrams: 10_000 }])).toBe('20 kg × 0:45');
  });

  it('writes a timed set per side as the total load in the spoken line too', () => {
    expect(spokenSetsLine([{ ...plank(75, 'per_side'), loadGrams: 10_000 }])).toBe(
      '20 kg por 1 min 15 s',
    );
    expect(spokenSetsLine([side(14, 10), total(28, 8)])).toBe('28 × 10, 28 × 8');
  });

  it('shows a set as its total with `inTotal`, keeping reps, time and kind', () => {
    expect(setLine(inTotal(side(20, 12)))).toBe('40 × 12');
    expect(inTotal(side(20, 12))).toMatchObject({
      kind: 'work',
      reps: 12,
      loadType: 'total',
      loadGrams: 40_000,
    });
    const total40 = total(40, 12);
    expect(inTotal(total40)).toEqual(total40);
  });
});

describe('the same texts in words for a screen reader', () => {
  it('says a maximum and a total by measure, a time in words', () => {
    expect(spokenMax(72500, 'reps')).toBe('72,5 kg');
    expect(spokenMax(50, 'time')).toBe('50 s');
    expect(spokenTotal(1300000, 'reps')).toBe('1.300 kg');
    expect(spokenTotal(95, 'time')).toBe('1 min 35 s');
  });

  it('says the change of the maximum with the amount in words', () => {
    const earlier = evolutionPoints([session(10, [timeSet(1, 45)])], 'time');
    const later = evolutionPoints(
      [session(10, [timeSet(1, 45)]), session(20, [timeSet(1, 60)])],
      'time',
    );
    expect(spokenChange(later, '3m', 'time')).toBe('15 s a mais em 3 meses');
    expect(spokenChange([...earlier, ...earlier], '3m', 'time')).toBe('mesmo tempo em 3 meses');
    expect(spokenChange(earlier, '3m', 'time')).toBe('primeiro registro');
    const reps = evolutionPoints(bench, 'reps');
    expect(spokenChange(reps, '3m', 'reps')).toBe(describeChange(reps, '3m', 'reps'));
  });

  it('says the sets of a line, the times in words', () => {
    const plank = evolutionPoints([session(10, [timeSet(1, 50), timeSet(2, 75, 10000)])], 'time');
    expect(spokenSetsLine(pointAt(0, plank).workSets)).toBe('50 s, 10 kg por 1 min 15 s');
    const points = evolutionPoints(bench, 'reps');
    expect(spokenSetsLine(pointAt(7, points).workSets)).toBe('70 × 10, 75 × 8');
  });
});

describe('a set in parts in the evolution', () => {
  it('takes the heaviest done part and counts the work of every done part', () => {
    const part = (loadGrams: number, reps: number) => ({
      plannedLoadGrams: null,
      plannedReps: null,
      loadGrams,
      reps,
      completedAt: 1,
      note: null,
    });
    const session = {
      workoutId: 'w1',
      date: '2026-12-09',
      startedAt: 1,
      title: 'Ficha A',
      titleParts: { routineName: 'Ficha A', variationLabel: null },
      placeId: null,
      placeName: null,
      routineName: 'Ficha A',
      variationLabel: 'A',
      position: 1,
      sets: [
        {
          kind: 'work' as const,
          measure: 'reps' as const,
          loadGrams: 40000,
          reps: 16,
          seconds: null,
          completedAt: 1,
          loadType: 'total' as const,
          technique: {
            parts: {
              kind: 'strip_set' as const,
              pauseSeconds: null,
              items: [part(40000, 8), part(50000, 5), part(30000, 3)],
            },
            extras: [],
            ways: [],
          },
        },
      ],
    };
    const [point] = evolutionPoints([session as never], 'reps');
    expect(point?.maxValue).toBe(50000);
    expect(point?.companion).toBe(5);
    expect(point?.total).toBe(40000 * 8 + 50000 * 5 + 30000 * 3);
  });
});

describe('setLine of a set in parts', () => {
  it('writes the first load and the repetitions of each done part', () => {
    const part = (kg: number, reps: number, done = true) => ({
      plannedLoadGrams: null,
      plannedReps: null,
      loadGrams: kg * 1000,
      reps,
      completedAt: done ? 1 : null,
      note: null,
    });
    expect(
      setLine({
        kind: 'work',
        measure: 'reps',
        loadGrams: 47600,
        reps: 19,
        seconds: null,
        completedAt: 1,
        loadType: 'total',
        technique: {
          parts: {
            kind: 'drop_set',
            pauseSeconds: null,
            items: [part(47.6, 8), part(37.6, 6), part(27.6, 5), part(20, 4, false)],
          },
          extras: [],
          ways: [],
        },
      }),
    ).toBe('47,6 × 8+6+5');
  });
});
