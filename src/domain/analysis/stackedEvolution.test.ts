import type { SliceSet, SliceWorkout } from './slices';
import { shortDate, stackColor, stackedPoints, stackLabels, stackOrder } from './stackedEvolution';

type Done = [group: string, exercise: string, loadKg: number, reps: number];

const GROUP_IDS: Record<string, string> = {
  Costas: 'g-costas',
  Bíceps: 'g-biceps',
  Abdômen: 'g-abs',
};

const set = ([group, exercise, loadKg, reps]: Done, extra: Partial<SliceSet> = {}): SliceSet => ({
  exerciseId: `ex-${exercise}`,
  exerciseName: exercise,
  groupId: GROUP_IDS[group] ?? group,
  groupName: group,
  kind: 'work',
  measure: 'reps',
  loadGrams: loadKg * 1000,
  reps,
  completedAt: 1,
  loadType: 'total',
  ...extra,
});

const session = (date: string, done: Done[], extra: SliceSet[] = []): SliceWorkout => ({
  workoutId: `w-${date}`,
  routineId: 'r-b',
  routineName: 'Ficha B',
  titleParts: { name: 'Ficha B', variation: null },
  date,
  startedAt: Date.parse(date),
  placeId: null,
  placeName: null,
  timesKnown: true,
  elapsedMs: 0,
  sets: [...done.map((item) => set(item)), ...extra],
});

const PUXADA = 'Puxada alta pela frente';
const CURVADA = 'Remada curvada com barra';
const BAIXA = 'Remada baixa na polia';
const ROSCA_W = 'Rosca direta com barra W';
const MARTELO = 'Rosca martelo';

// The emulator's Ficha B (mockup 200): 4.230, 5.432, 5.679 and 5.512 kg.
const FICHA_B: SliceWorkout[] = [
  session('2026-11-03', [
    ['Costas', PUXADA, 50, 30],
    ['Costas', CURVADA, 50, 24],
    ['Costas', BAIXA, 45, 20],
    ['Bíceps', ROSCA_W, 25, 18],
    ['Bíceps', MARTELO, 12, 15],
  ]),
  session(
    '2026-11-10',
    [
      ['Costas', PUXADA, 60, 27],
      ['Costas', CURVADA, 55, 22],
      ['Costas', BAIXA, 55, 28],
      ['Bíceps', ROSCA_W, 25, 30],
      ['Bíceps', MARTELO, 13, 24],
    ],
    [
      // Out of the work: a warm-up, a pending set and a set by time.
      set(['Costas', PUXADA, 30, 10], { kind: 'warmup' }),
      set(['Costas', PUXADA, 60, 10], { completedAt: null }),
      set(['Abdômen', 'Prancha', 0, 0], { measure: 'time', reps: null }),
    ],
  ),
  session('2026-11-18', [
    ['Costas', PUXADA, 60, 29],
    ['Costas', CURVADA, 55, 21],
    ['Costas', BAIXA, 55, 29],
    ['Bíceps', ROSCA_W, 27.5, 30],
    ['Bíceps', MARTELO, 13, 28],
  ]),
  session('2026-11-24', [
    ['Costas', PUXADA, 62.5, 30],
    ['Costas', CURVADA, 57.5, 15],
    ['Costas', BAIXA, 57.5, 29],
    ['Bíceps', ROSCA_W, 27.5, 27],
    ['Bíceps', MARTELO, 13, 28],
  ]),
];

const kg = (work: number | undefined) => Math.round((work ?? 0) / 1000);

describe('stackedPoints', () => {
  it('sums the work of each workout by group, oldest first, with the difference to the one before', () => {
    const points = stackedPoints(FICHA_B, 'group');
    expect(points.map((point) => point.workoutId)).toEqual([
      'w-2026-11-03',
      'w-2026-11-10',
      'w-2026-11-18',
      'w-2026-11-24',
    ]);
    expect(points.map((point) => kg(point.total))).toEqual([4230, 5432, 5679, 5512]);
    expect(points.map((point) => point.diff && [point.diff.direction, point.diff.text])).toEqual([
      null,
      ['up', '1.202 kg'],
      ['up', '247 kg'],
      ['down', '167 kg'],
    ]);
    const last = points[3];
    expect(kg(last?.parts.get('g-costas'))).toBe(4405);
    expect(kg(last?.parts.get('g-biceps'))).toBe(1107);
    // A group with only sets by time draws nothing.
    expect(points[1]?.parts.has('g-abs')).toBe(false);
  });

  it('sums by exercise for a muscle group', () => {
    const costas = FICHA_B.map((item) => ({
      ...item,
      sets: item.sets.filter((one) => one.groupName === 'Costas'),
    }));
    const last = stackedPoints(costas, 'exercise')[3];
    expect(kg(last?.parts.get(`ex-${PUXADA}`))).toBe(1875);
    expect(kg(last?.parts.get(`ex-${CURVADA}`))).toBe(863);
    expect(kg(last?.parts.get(`ex-${BAIXA}`))).toBe(1668);
    expect(kg(last?.total)).toBe(4405);
  });

  it('counts a load by side twice, and keeps a workout with nothing done as zero', () => {
    const points = stackedPoints(
      [
        session('2026-11-01', []),
        {
          ...session('2026-11-02', []),
          sets: [set(['Bíceps', MARTELO, 6.5, 10], { loadType: 'per_side' })],
        },
      ],
      'group',
    );
    expect(points.map((point) => kg(point.total))).toEqual([0, 130]);
    expect(points[1]?.diff).toMatchObject({ direction: 'up', text: '130 kg' });
  });
});

describe('stackOrder', () => {
  it('puts the biggest part of the period first, with its name', () => {
    const points = stackedPoints(FICHA_B, 'group');
    expect(stackOrder(points, stackLabels(FICHA_B, 'group'))).toEqual([
      { key: 'g-costas', label: 'Costas' },
      { key: 'g-biceps', label: 'Bíceps' },
    ]);
  });
});

describe('stackColor', () => {
  const six = ['a', 'b', 'c', 'd', 'e', 'f'].map((color) => ({ color }));

  it('takes the colours in order and starts again after the last', () => {
    expect(stackColor(0, six)).toBe('a');
    expect(stackColor(5, six)).toBe('f');
    expect(stackColor(7, six)).toBe('b');
  });
});

describe('shortDate', () => {
  it('writes the day without a leading zero', () => {
    expect(shortDate('2026-11-24')).toBe('24/11');
    expect(shortDate('2026-11-03')).toBe('3/11');
  });
});
