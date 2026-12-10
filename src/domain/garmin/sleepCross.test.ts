import { automaticVariationLabel } from '@/domain/routines/recurrence';

import { sleepCross, sleepCrossText, type CrossWorkout } from './sleepCross';

let clock = 0;
function workout(
  routineId: string,
  variationIndex: number,
  work: number,
  nightScore: number | null,
): CrossWorkout {
  clock += 1;
  const routineName = routineId === 'b' ? 'Ficha B' : 'Peito e costas';
  return {
    routineId,
    routineName,
    variationIndex,
    variationLabel: automaticVariationLabel(routineName, variationIndex, 1),
    variationCount: 1,
    date: '2026-12-01',
    startedAt: clock,
    work,
    nightScore,
  };
}

const sides = (routine: string, good: number[], weak: number[]) => [
  ...good.map((work) => workout(routine, 0, work, 85)),
  ...weak.map((work) => workout(routine, 0, work, 70)),
];

describe('sleepCross', () => {
  it('says how much more work came after good nights', () => {
    const cross = sleepCross(sides('b', [106, 106, 106], [100, 100, 100]));
    expect(cross).toEqual({ title: 'Ficha B', percent: 6, good: 3, weak: 3 });
    expect(sleepCrossText(cross!)).toEqual({
      before: 'Na Ficha B, depois de noite com nota 80 ou mais, você fez ',
      strong: '6% mais trabalho',
      after: ' (3 treinos contra 3).',
    });
  });

  it('says less work, and no clear difference under 3%', () => {
    expect(sleepCrossText(sleepCross(sides('b', [90, 90, 90], [100, 100, 100]))!).strong).toBe(
      '10% menos trabalho',
    );
    expect(sleepCrossText(sleepCross(sides('b', [102, 102, 102], [100, 100, 100]))!).strong).toBe(
      'sem diferença clara',
    );
  });

  it('says nothing with 3 against 2', () => {
    expect(sleepCross(sides('b', [1, 1, 1], [1, 1]))).toBeNull();
  });

  it('picks the pair with most workouts when two qualify', () => {
    const cross = sleepCross([
      ...sides('b', [1, 1, 1], [1, 1, 1]),
      ...sides('p', [1, 1, 1, 1], [1, 1, 1]),
    ]);
    expect(cross).toMatchObject({ title: 'Peito e costas', good: 4, weak: 3 });
    expect(sleepCrossText(cross!).before.startsWith('Na ficha Peito e costas, ')).toBe(true);
  });

  it('leaves out a workout with no night', () => {
    expect(sleepCross([...sides('b', [1, 1, 1], [1, 1]), workout('b', 0, 1, null)])).toBeNull();
  });
});
