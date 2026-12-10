import type { Workout } from '@/domain/workouts/types';

import { encodeSamples, decodeSamples } from './heartRate';
import { doneSetsOf, exerciseBands, peakOf, setBands, thinLine, type DoneSet } from './setBands';

const T0 = new Date(2026, 11, 8, 10, 0).getTime();
const S = 1000;
const workout = { startedAt: T0, restSeconds: 90 };

function set(
  exercise: string,
  index: number,
  label: string,
  at: number,
  groupKey: number | null = null,
): DoneSet {
  return {
    exerciseId: exercise,
    exerciseIndex: index,
    kind: label.startsWith('A') ? 'warmup' : 'work',
    label,
    completedAt: T0 + at * S,
    groupKey,
  };
}

// Three sets of one exercise, concluded at 1:00, 3:00 and 5:00.
const three = [set('ex1', 0, 'A1', 60), set('ex1', 0, 'T1', 180), set('ex1', 0, 'T2', 300)];

describe('doneSetsOf', () => {
  it('gives the done sets in the order they were done, labelled within each exercise', () => {
    const exercise = (id: string, sets: [string, number | null][]) => ({
      exerciseId: id,
      sets: sets.map(([kind, at]) => ({ kind, completedAt: at === null ? null : T0 + at * S })),
    });
    const w = {
      exercises: [
        exercise('a', [
          ['warmup', 10],
          ['work', 100],
          ['work', null],
        ]),
        { ...exercise('b', [['work', 50]]), group: { key: 1, kind: 'biset' } },
      ],
    } as unknown as Pick<Workout, 'exercises'>;
    expect(doneSetsOf(w).map((s) => `${s.exerciseId}:${s.label}`)).toEqual([
      'a:A1',
      'b:T1',
      'a:T1',
    ]);
    expect(doneSetsOf(w).map((s) => s.groupKey)).toEqual([null, 1, null]);
  });
});

describe('setBands', () => {
  it('takes the watch times, in order, when both sides have as many sets', () => {
    // The watch called them anything at all: only the order counts.
    const marks: [number, number][] = [
      [T0 + 20 * S, T0 + 55 * S],
      [T0 + 140 * S, T0 + 178 * S],
      [T0 + 262 * S, T0 + 299 * S],
    ];
    const bands = setBands(three, marks, workout);
    expect(bands.map((b) => [b.label, b.start, b.end])).toEqual([
      ['A1', marks[0]![0], marks[0]![1]],
      ['T1', marks[1]![0], marks[1]![1]],
      ['T2', marks[2]![0], marks[2]![1]],
    ]);
  });

  it('falls back to the app times for the whole workout with one mark more or less', () => {
    const fewer = setBands(three, [[T0 + 20 * S, T0 + 55 * S]], workout);
    const more = setBands(
      three,
      [
        [T0, T0 + 9 * S],
        [T0, T0 + 9 * S],
        [T0, T0 + 9 * S],
        [T0, T0 + 9 * S],
      ],
      workout,
    );
    for (const bands of [fewer, more]) {
      // The first set starts with the workout; the next ones after the rest that follows a set.
      expect(bands.map((b) => [(b.start - T0) / S, (b.end - T0) / S])).toEqual([
        [0, 60],
        [150, 180],
        [270, 300],
      ]);
    }
  });

  it('gives a 4-second mark the app window for that set only', () => {
    const marks: [number, number][] = [
      [T0 + 20 * S, T0 + 55 * S],
      [T0 + 170 * S, T0 + 174 * S],
      [T0 + 262 * S, T0 + 299 * S],
    ];
    const bands = setBands(three, marks, workout);
    expect([(bands[1]!.start - T0) / S, (bands[1]!.end - T0) / S]).toEqual([150, 180]);
    expect(bands[2]!.start).toBe(marks[2]![0]);
  });

  it('never starts a set before the end of the one before', () => {
    const bands = setBands([set('ex1', 0, 'T1', 60), set('ex1', 0, 'T2', 66)], [], workout);
    expect((bands[1]!.start - T0) / S).toBe(60);
    expect((bands[1]!.end - T0) / S).toBe(66);
  });

  it('keeps a set at least 10 s long when the one before ended long enough ago', () => {
    const bands = setBands([set('ex1', 0, 'T1', 60), set('ex1', 0, 'T2', 120)], [], workout);
    expect((bands[1]!.start - T0) / S).toBe(110);
  });

  it('starts the next exercise of a round at the end of the one before it, with no rest', () => {
    const sets = [
      set('a', 0, 'T1', 60, 1),
      set('b', 1, 'T1', 100, 1),
      set('a', 0, 'T2', 250, 1),
      set('b', 1, 'T2', 290, 1),
    ];
    const bands = setBands(sets, [], workout);
    expect(bands.map((b) => [(b.start - T0) / S, (b.end - T0) / S])).toEqual([
      [0, 60],
      [60, 100],
      [190, 250],
      [250, 290],
    ]);
  });

  it('leaves out a pause: a set starts one rest after the one before, never at the pause', () => {
    // 20 minutes of pause between the two sets.
    const bands = setBands([set('ex1', 0, 'T1', 60), set('ex1', 0, 'T2', 1320)], [], workout);
    expect((bands[1]!.start - T0) / S).toBe(150);
  });
});

describe('exerciseBands', () => {
  it('joins the sets of an exercise, and cuts the band where a bi-set interleaves', () => {
    const sets = [
      set('a', 0, 'T1', 60),
      set('b', 1, 'T1', 120),
      set('a', 0, 'T2', 240),
      set('b', 1, 'T2', 300),
      set('c', 2, 'T1', 500),
      set('c', 2, 'T2', 600),
    ];
    const bands = exerciseBands(setBands(sets, [], { startedAt: T0, restSeconds: 30 }));
    expect(bands.map((b) => b.exerciseId)).toEqual(['a', 'b', 'a', 'b', 'c']);
    expect((bands[4]!.end - T0) / S).toBe(600);
  });
});

describe('peaks and the line', () => {
  // One reading a second for 2 minutes: 100, then a peak of 150 at 1:00.
  const readings = Array.from({ length: 120 }, (_, i): [number, number] => [
    T0 + i * S,
    i === 60 ? 150 : 100,
  ]);
  const samples = decodeSamples(encodeSamples(readings, T0, 1), T0, 1);

  it('takes the peak of a set from the raw readings', () => {
    expect(peakOf(samples, { start: T0 + 30 * S, end: T0 + 90 * S })).toBe(150);
    // Thinned to 4 points, the bucket of the peak is an average: the label must not use it.
    const thin = thinLine(samples, T0, T0 + 120 * S, 4).flat();
    expect(thin).toHaveLength(4);
    expect(Math.max(...thin.map((point) => point.value))).toBeLessThan(150);
  });

  it('has no peak for a set with no reading', () => {
    expect(peakOf(samples, { start: T0 + 500 * S, end: T0 + 600 * S })).toBeNull();
  });

  it('keeps a long workout one line when each dp holds more than 30 s', () => {
    const long = Array.from({ length: 9600 }, (_, i): [number, number] => [T0 + i * S, 100]);
    const samples2h = decodeSamples(encodeSamples(long, T0, 1), T0, 1);
    expect(thinLine(samples2h, T0, T0 + 9600 * S, 290)).toHaveLength(1);
  });

  it('breaks the line after more than 30 s with no reading', () => {
    const gappy = decodeSamples(
      encodeSamples(
        readings.filter((_, i) => i < 20 || i > 70),
        T0,
        1,
      ),
      T0,
      1,
    );
    expect(thinLine(gappy, T0, T0 + 120 * S, 120)).toHaveLength(2);
  });
});
