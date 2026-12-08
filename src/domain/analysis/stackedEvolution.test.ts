import {
  BAIXA,
  CURVADA,
  FICHA_B,
  MARTELO,
  PUXADA,
  sliceSession as session,
  sliceSet as set,
} from '@/testing/stackedFixtures';

import { shortDate, stackColor, stackedPoints, stackLabels, stackOrder } from './stackedEvolution';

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
