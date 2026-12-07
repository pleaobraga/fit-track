import {
  numberRows,
  pickColumns,
  positionSummary,
  visibleColumns,
  NUMBER_HEADERS,
  SUMMARY_HEADERS,
} from './comparison';
import { evolutionPoints, type EvolutionPoint, type SessionSet } from './evolution';
import { bench } from './testing/benchSessions';

function timeSet(completedAt: number, seconds: number, loadGrams = 0): SessionSet {
  return {
    kind: 'work',
    measure: 'time',
    loadGrams,
    reps: null,
    seconds,
    completedAt,
    loadType: 'total',
  };
}

function point(
  day: number,
  position: number,
  maxValue: number,
  companion: number,
  total: number,
): EvolutionPoint {
  return {
    workoutId: `w-${day}`,
    date: `2026-11-${String(day).padStart(2, '0')}`,
    title: 'Ficha A',
    titleParts: { name: 'Ficha A', variation: null },
    placeName: null,
    position,
    maxValue,
    companion,
    total,
    workSets: [],
  };
}

describe('numberRows', () => {
  const points = evolutionPoints(bench, 'reps');

  it('compares each workout with the previous one, newest first', () => {
    const rows = numberRows(points, 'reps', 'previous');
    expect(rows).toHaveLength(8);
    expect(rows[0]).toMatchObject({
      workoutId: 'w-11-26',
      date: '2026-11-26',
      position: 1,
      changedFrom: 3,
      note: null,
      values: [
        { text: '75', unit: 'kg' },
        { text: '8', unit: null },
        { text: '1.300', unit: 'kg' },
      ],
    });
    expect(rows[0]?.diffs?.map((d) => [d.direction, d.text])).toEqual([
      ['up', '5 kg'],
      ['up', '2 reps'],
      ['up', '230 kg'],
    ]);
    expect(rows[0]?.diffs?.map((d) => d.spoken)).toEqual([
      '5 kg a mais',
      '2 repetições a mais',
      '230 kg a mais',
    ]);
    expect(rows[1]?.diffs?.map((d) => [d.direction, d.text])).toEqual([
      ['down', '5 kg'],
      ['down', '1 rep'],
      ['down', '155 kg'],
    ]);
    expect(rows[1]?.diffs?.map((d) => d.spoken)).toEqual([
      '5 kg a menos',
      '1 repetição a menos',
      '155 kg a menos',
    ]);
    expect(rows[1]?.changedFrom).toBe(1);
    expect(rows[2]?.changedFrom).toBeNull();
    expect(rows[3]?.changedFrom).toBe(3);
    expect(rows[4]?.diffs?.map((d) => d.text)).toEqual(['5 kg', '=', '105 kg']);
    expect(rows[4]?.diffs?.[1]).toEqual({ direction: 'same', text: '=', spoken: 'igual' });
    expect(rows[7]).toMatchObject({ diffs: null, note: 'primeiro treino do período' });
  });

  it('compares each workout with the last earlier one in the same position', () => {
    const rows = numberRows(points, 'reps', 'samePosition');
    expect(rows[0]?.diffs?.map((d) => [d.direction, d.text])).toEqual([
      ['same', '='],
      ['up', '1 rep'],
      ['up', '75 kg'],
    ]);
    expect(rows[1]?.diffs?.map((d) => d.text)).toEqual(['2,5 kg', '=', '40 kg']);
    expect(rows[4]).toMatchObject({ diffs: null, note: 'primeira vez nesta posição' });
    expect(rows[7]).toMatchObject({ diffs: null, note: 'primeiro treino do período' });
  });

  it('skips a workout of another position when comparing with the same position', () => {
    // 03/11 against 13/10: the 20/10 workout in between was done in the 3rd position
    const rows = numberRows(points, 'reps', 'samePosition');
    expect(rows[3]?.date).toBe('2026-11-03');
    expect(rows[3]?.diffs?.map((d) => [d.direction, d.text])).toEqual([
      ['same', '='],
      ['up', '2 reps'],
      ['up', '145 kg'],
    ]);
  });

  it('gives each equal difference its own object', () => {
    const diffs = numberRows(points, 'reps', 'previous')[4]?.diffs;
    const other = numberRows(points, 'reps', 'samePosition')[0]?.diffs;
    expect(diffs?.[1]).toEqual({ direction: 'same', text: '=', spoken: 'igual' });
    expect(diffs?.[1]).not.toBe(other?.[0]);
  });

  it('gives a single workout its note and no differences in both modes', () => {
    for (const mode of ['previous', 'samePosition'] as const) {
      const rows = numberRows(points.slice(0, 1), 'reps', mode);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        diffs: null,
        note: 'primeiro treino do período',
        changedFrom: null,
      });
    }
  });

  it('gives no rows for no points', () => {
    expect(numberRows([], 'reps', 'previous')).toEqual([]);
  });

  it('shows equal when the shown values are equal after rounding', () => {
    const rows = numberRows(
      [point(1, 1, 70_000, 8, 1_000_400), point(2, 1, 70_000, 8, 999_600)],
      'reps',
      'previous',
    );
    expect(rows[0]?.values[2]).toEqual({ text: '1.000', unit: 'kg' });
    expect(rows[0]?.diffs?.[2]).toEqual({ direction: 'same', text: '=', spoken: 'igual' });
  });

  it('compares timed points by longest time, load and total time', () => {
    const sessions = [
      [timeSet(1, 45), timeSet(2, 40), timeSet(3, 35)],
      [timeSet(1, 50), timeSet(2, 45), timeSet(3, 40)],
    ].map((sets, index) => ({
      workoutId: `t-${index}`,
      date: `2026-11-${String(index + 1).padStart(2, '0')}`,
      startedAt: new Date(2026, 10, index + 1, 18, 0).getTime(),
      title: 'Ficha B',
      titleParts: { name: 'Ficha B', variation: null },
      placeId: null,
      placeName: null,
      routineName: 'Ficha B',
      variationLabel: 'B',
      position: 2,
      sets,
    }));
    const rows = numberRows(evolutionPoints(sessions, 'time'), 'time', 'previous');
    expect(rows[0]?.values).toEqual([
      { text: '0:50', unit: null, spoken: '50 s' },
      { text: '0', unit: 'kg' },
      { text: '2:15', unit: null, spoken: '2 min 15 s' },
    ]);
    expect(rows[0]?.diffs?.map((d) => [d.direction, d.text])).toEqual([
      ['up', '0:05'],
      ['same', '='],
      ['up', '0:15'],
    ]);
    expect(rows[0]?.diffs?.[0]?.spoken).toBe('5 segundos a mais');
    expect(rows[0]?.diffs?.[2]?.spoken).toBe('15 segundos a mais');
  });

  it('spells longer time differences and a single second', () => {
    const rows = numberRows(
      [point(1, 1, 50, 0, 100), point(2, 1, 51, 2_500, 170)],
      'time',
      'previous',
    );
    expect(rows[0]?.diffs?.map((d) => d.spoken)).toEqual([
      '1 segundo a mais',
      '2,5 kg a mais',
      '1 minuto e 10 segundos a mais',
    ]);
    expect(rows[0]?.diffs?.[2]?.text).toBe('1:10');
  });
});

describe('headers', () => {
  it('names the columns of each measure', () => {
    expect(NUMBER_HEADERS.reps).toEqual(['maior carga', 'reps', 'trabalho']);
    expect(NUMBER_HEADERS.time).toEqual(['maior tempo', 'carga', 'tempo total']);
    expect(SUMMARY_HEADERS.reps).toEqual(['carga média', 'reps médias', 'trabalho médio']);
    expect(SUMMARY_HEADERS.time).toEqual(['tempo médio', 'carga média', 'total médio']);
  });
});

describe('positionSummary', () => {
  const points = evolutionPoints(bench, 'reps');

  it('summarizes the usual position and the other one with its difference', () => {
    const summary = positionSummary(points, 'reps');
    expect(summary?.cards.map((c) => [c.title, c.countText, c.usual])).toEqual([
      ['1º do treino', '6 treinos', true],
      ['3º do treino', '2 treinos', false],
    ]);
    expect(summary?.cards.map((c) => c.values.map((v) => [v.text, v.unit]))).toEqual([
      [
        ['72,5', 'kg'],
        ['7,7', null],
        ['1.238', 'kg'],
      ],
      [
        ['68,8', 'kg'],
        ['6', null],
        ['1.050', 'kg'],
      ],
    ]);
    expect(summary?.cards[0]?.diffs).toBeNull();
    expect(summary?.cards[1]?.diffs?.map((d) => [d.direction, d.text])).toEqual([
      ['down', '3,7 kg'],
      ['down', '1,7 reps'],
      ['down', '188 kg'],
    ]);
    expect(summary?.cards[1]?.diffs?.map((d) => d.spoken)).toEqual([
      '3,7 kg a menos',
      '1,7 repetições a menos',
      '188 kg a menos',
    ]);
    expect(summary?.caption).toBe('Diferenças do 3º em relação ao 1º, a posição de sempre.');
  });

  it('is null when the period has a single position', () => {
    expect(
      positionSummary(
        points.filter((p) => p.position === 1),
        'reps',
      ),
    ).toBeNull();
    expect(positionSummary([], 'reps')).toBeNull();
  });

  it('makes one card per position, the usual one first, for three positions', () => {
    const three = [
      point(1, 2, 60_000, 10, 600_000),
      point(2, 3, 62_000, 10, 620_000),
      point(3, 1, 70_000, 8, 700_000),
      point(4, 2, 62_000, 10, 640_000),
      point(5, 2, 64_000, 10, 660_000),
    ];
    const summary = positionSummary(three, 'reps');
    expect(summary?.cards.map((c) => [c.title, c.countText, c.usual])).toEqual([
      ['2º do treino', '3 treinos', true],
      ['1º do treino', '1 treino', false],
      ['3º do treino', '1 treino', false],
    ]);
    expect(summary?.cards[1]?.diffs?.map((d) => [d.direction, d.text])).toEqual([
      ['up', '8 kg'],
      ['down', '2 reps'],
      ['up', '67 kg'],
    ]);
    expect(summary?.cards[2]?.diffs?.map((d) => [d.direction, d.text])).toEqual([
      ['same', '='],
      ['same', '='],
      ['down', '13 kg'],
    ]);
    expect(summary?.caption).toBe('Diferenças em relação ao 2º, a posição de sempre.');
  });

  it('takes the differences between the averages as shown, for repetitions', () => {
    // averages 7,25 and 5,33 are shown as 7,3 and 5,3: the difference is 2, not 1,9
    const summary = positionSummary(
      [
        point(1, 1, 70_000, 7, 100_000),
        point(2, 1, 70_000, 7, 100_000),
        point(3, 1, 70_000, 7, 100_000),
        point(4, 1, 70_000, 8, 100_000),
        point(5, 2, 70_000, 5, 100_000),
        point(6, 2, 70_000, 5, 100_000),
        point(7, 2, 70_000, 6, 100_000),
      ],
      'reps',
    );
    expect(summary?.cards.map((c) => c.values[1]?.text)).toEqual(['7,3', '5,3']);
    expect(summary?.cards[1]?.diffs?.[1]).toMatchObject({ direction: 'down', text: '2 reps' });
  });

  it('takes the differences between the averages as shown, for time', () => {
    // averages 10,5 s and 5,33 s are shown as 11 s and 5 s: the difference is 6 s, not 5 s
    const summary = positionSummary(
      [
        point(1, 1, 10, 0, 100),
        point(2, 1, 10, 0, 100),
        point(3, 1, 11, 0, 100),
        point(4, 1, 11, 0, 100),
        point(5, 2, 5, 0, 100),
        point(6, 2, 5, 0, 100),
        point(7, 2, 6, 0, 100),
      ],
      'time',
    );
    expect(summary?.cards.map((c) => c.values[0]?.text)).toEqual(['0:11', '0:05']);
    expect(summary?.cards[1]?.diffs?.[0]).toMatchObject({ direction: 'down', text: '0:06' });
    expect(summary?.cards[1]?.diffs?.[0]?.spoken).toBe('6 segundos a menos');
  });

  it('shows equal when the shown averages are equal but the unrounded ones are not', () => {
    const summary = positionSummary(
      [
        point(1, 1, 70_040, 8, 1_000_400),
        point(2, 1, 70_040, 8, 1_000_400),
        point(3, 2, 69_960, 8, 999_600),
      ],
      'reps',
    );
    expect(summary?.cards.map((c) => c.values.map((v) => v.text))).toEqual([
      ['70', '8', '1.000'],
      ['70', '8', '1.000'],
    ]);
    expect(summary?.cards[1]?.diffs?.map((d) => d.direction)).toEqual(['same', 'same', 'same']);
  });

  it('averages zero loads without NaN', () => {
    const summary = positionSummary(
      [point(1, 1, 0, 12, 0), point(2, 1, 0, 10, 0), point(3, 2, 0, 12, 0)],
      'reps',
    );
    expect(summary?.cards[0]?.values.map((v) => v.text)).toEqual(['0', '11', '0']);
    expect(summary?.cards[1]?.diffs?.map((d) => [d.direction, d.text])).toEqual([
      ['same', '='],
      ['up', '1 rep'],
      ['same', '='],
    ]);
  });

  it('summarizes timed points in whole seconds', () => {
    const summary = positionSummary(
      [point(1, 1, 45, 0, 100), point(2, 1, 51, 5_000, 136), point(3, 2, 60, 0, 150)],
      'time',
    );
    expect(summary?.cards.map((c) => c.values.map((v) => [v.text, v.unit]))).toEqual([
      [
        ['0:48', null],
        ['2,5', 'kg'],
        ['1:58', null],
      ],
      [
        ['1:00', null],
        ['0', 'kg'],
        ['2:30', null],
      ],
    ]);
    expect(summary?.cards[1]?.diffs?.map((d) => [d.direction, d.text])).toEqual([
      ['up', '0:12'],
      ['down', '2,5 kg'],
      ['up', '0:32'],
    ]);
  });
});

describe('visibleColumns', () => {
  const plankPoint = (day: number, ...loads: number[]): EvolutionPoint => ({
    ...point(day, 1, 45, 0, 45 * loads.length),
    workSets: loads.map((load, index) => timeSet(index, 45, load)),
  });

  it('keeps the three columns of an exercise by repetitions', () => {
    expect(visibleColumns(evolutionPoints(bench, 'reps'), 'reps')).toEqual([0, 1, 2]);
  });

  it('leaves the "carga" column out of an exercise by time when no work set of the period had a load', () => {
    expect(visibleColumns([plankPoint(11, 0, 0), plankPoint(26, 0)], 'time')).toEqual([0, 2]);
  });

  it('keeps it when a single set of a single workout had a load', () => {
    expect(visibleColumns([plankPoint(11, 0, 0), plankPoint(26, 0, 10_000)], 'time')).toEqual([
      0, 1, 2,
    ]);
  });

  it('leaves it out for a period with no workout', () => {
    expect(visibleColumns([], 'time')).toEqual([0, 2]);
  });
});

describe('pickColumns', () => {
  it('gives the entries at the columns, in order', () => {
    expect(pickColumns(['a', 'b', 'c'], [0, 2])).toEqual(['a', 'c']);
    expect(pickColumns(['a', 'b', 'c'], [0, 1, 2])).toEqual(['a', 'b', 'c']);
  });
});
