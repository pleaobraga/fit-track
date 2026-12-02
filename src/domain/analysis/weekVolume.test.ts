import type { LoadType } from '@/domain/loadType';

import {
  previousWeekNote,
  setCountText,
  spokenAgainstPreviousWeek,
  weekVolume,
  weekWorkDiff,
  type WeekWorkSet,
} from './weekVolume';

const NAMES: Record<string, string> = {
  quad: 'Quadríceps',
  peito: 'Peito',
  costas: 'Costas',
  ombros: 'Ombros',
  triceps: 'Tríceps',
  biceps: 'Bíceps',
  abdomen: 'Abdômen',
  core: 'Core',
};

function set(
  groupId: string,
  loadKg: number,
  reps: number,
  workoutId = 'w1',
  loadType: LoadType = 'total',
): WeekWorkSet {
  return {
    kind: 'work',
    measure: 'reps',
    loadGrams: Math.round(loadKg * 1000),
    reps,
    completedAt: 1,
    loadType,
    workoutId,
    groupId,
    groupName: NAMES[groupId] ?? groupId,
    seconds: null,
  };
}

function timed(groupId: string, seconds: number, workoutId = 'w1'): WeekWorkSet {
  return {
    kind: 'work',
    measure: 'time',
    loadGrams: 0,
    reps: null,
    completedAt: 1,
    loadType: 'total',
    workoutId,
    groupId,
    groupName: NAMES[groupId] ?? groupId,
    seconds,
  };
}

/** `count` copies of a set, spread over the four workouts of the week. */
function many(count: number, make: (workoutId: string) => WeekWorkSet, start = 0): WeekWorkSet[] {
  return Array.from({ length: count }, (_, index) => make(`w${((start + index) % 4) + 1}`));
}

const mockupWeek: WeekWorkSet[] = [
  ...many(10, (w) => set('quad', 100, 10, w)),
  ...many(5, (w) => set('quad', 80, 6, w)),
  ...many(12, (w) => set('peito', 70, 10, w)),
  ...many(2, (w) => set('peito', 60, 12, w)),
  ...many(10, (w) => set('costas', 65, 10, w)),
  ...many(2, (w) => set('costas', 82.5, 10, w)),
  ...many(6, (w) => set('ombros', 50, 10, w)),
  ...many(3, (w) => set('ombros', 42, 10, w)),
  ...many(4, (w) => set('triceps', 40, 10, w)),
  ...many(2, (w) => set('triceps', 44, 10, w)),
  ...many(6, (w) => set('biceps', 35.5, 10, w)),
  ...many(3, (w) => timed('abdomen', 50, w)),
];

const mockupPreviousWeek: WeekWorkSet[] = [
  set('quad', 11_250, 1),
  set('peito', 9_220, 1),
  set('costas', 8_450, 1),
  set('ombros', 4_260, 1),
  set('triceps', 2_600, 1),
  set('biceps', 2_040, 1),
];

describe('weekVolume', () => {
  it('sums the week of the mockup: work, workouts, sets, groups by work and the differences', () => {
    const volume = weekVolume(mockupWeek, mockupPreviousWeek);
    expect(volume.work).toBe(39_260_000);
    expect(volume.workoutCount).toBe(4);
    expect(volume.setCount).toBe(65);
    expect(volume.diff).toEqual({ direction: 'up', text: '1.440 kg', spoken: '1.440 kg a mais' });
    expect(volume.groups.map((group) => [group.name, group.work, group.sets])).toEqual([
      ['Quadríceps', 12_400_000, 15],
      ['Peito', 9_840_000, 14],
      ['Costas', 8_150_000, 12],
      ['Ombros', 4_260_000, 9],
      ['Tríceps', 2_480_000, 6],
      ['Bíceps', 2_130_000, 6],
    ]);
    expect(volume.groups[0]?.fraction).toBe(1);
    expect(volume.groups[1]?.fraction).toBeCloseTo(9840 / 12400);
    expect(volume.groups.map((group) => [group.diff?.direction, group.diff?.text])).toEqual([
      ['up', '1.150 kg'],
      ['up', '620 kg'],
      ['down', '300 kg'],
      ['same', '='],
      ['down', '120 kg'],
      ['up', '90 kg'],
    ]);
    expect(volume.timedGroups).toEqual([
      { groupId: 'abdomen', name: 'Abdômen', sets: 3, seconds: 150 },
    ]);
    expect(volume.hasTimedSets).toBe(true);
  });

  it('leaves warm-ups and pending sets out of the work, the sets and the workouts', () => {
    const volume = weekVolume(
      [
        set('quad', 100, 10, 'w1'),
        { ...set('quad', 40, 12, 'w2'), kind: 'warmup' },
        { ...set('quad', 100, 10, 'w3'), completedAt: null },
        { ...timed('abdomen', 60, 'w4'), completedAt: null },
      ],
      [],
    );
    expect(volume.work).toBe(1_000_000);
    expect(volume.setCount).toBe(1);
    expect(volume.workoutCount).toBe(1);
    expect(volume.timedGroups).toEqual([]);
    expect(volume.hasTimedSets).toBe(false);
  });

  it('keeps a group with sets by reps and by time in the rows, counting both, and not in the line', () => {
    const volume = weekVolume([set('abdomen', 0, 20), timed('abdomen', 60)], []);
    expect(volume.groups).toEqual([
      { groupId: 'abdomen', name: 'Abdômen', work: 0, sets: 2, fraction: 0, diff: null },
    ]);
    expect(volume.timedGroups).toEqual([]);
    expect(volume.hasTimedSets).toBe(true);
  });

  it('gives every bar a share of 0 when every load is zero', () => {
    const volume = weekVolume([set('quad', 0, 10), set('peito', 0, 12)], []);
    expect(volume.groups.map((group) => group.fraction)).toEqual([0, 0]);
  });

  it('counts a set recorded per side twice in the week, in its group and in the total', () => {
    const volume = weekVolume([set('quad', 20, 12, 'w1', 'per_side')], []);
    expect(volume.groups[0]?.work).toBe(480_000);
    expect(volume.work).toBe(480_000);
    expect(weekVolume([set('quad', 20, 12)], []).work).toBe(240_000);

    // A side and its total are one weight: the same work against the week before.
    const against = weekVolume(
      [set('quad', 20, 12, 'w1', 'per_side')],
      [set('quad', 40, 12, 'w1', 'total')],
    );
    expect(against.work).toBe(480_000);
    expect(against.diff?.direction).toBe('same');
    expect(against.groups[0]?.diff?.direction).toBe('same');
  });

  it('compares a group that is new this week with nothing', () => {
    const volume = weekVolume([set('quad', 1, 1000)], [set('peito', 500, 1)]);
    const quad = volume.groups.find((group) => group.groupId === 'quad');
    expect(quad?.diff).toEqual({ direction: 'up', text: '1.000 kg', spoken: '1.000 kg a mais' });
  });

  it('leaves a group done only the week before out of the rows', () => {
    const volume = weekVolume([set('peito', 100, 10)], [set('costas', 100, 10)]);
    expect(volume.groups.map((group) => group.name)).toEqual(['Peito']);
  });

  it('gives no difference at all when the week before had no workout', () => {
    for (const previous of [[], [{ ...set('quad', 40, 12), kind: 'warmup' as const }]]) {
      const volume = weekVolume([set('quad', 100, 10), set('peito', 50, 10)], previous);
      expect(volume.diff).toBeNull();
      expect(volume.groups.map((group) => group.diff)).toEqual([null, null]);
    }
  });

  it('gives zeros for an empty week and the drop against the week before', () => {
    const volume = weekVolume([], [set('quad', 100, 10)]);
    expect(volume).toEqual({
      work: 0,
      workoutCount: 0,
      setCount: 0,
      groups: [],
      timedGroups: [],
      hasTimedSets: false,
      diff: { direction: 'down', text: '1.000 kg', spoken: '1.000 kg a menos' },
    });
  });

  it('breaks a tie of work by the group name, and orders the timed groups by time', () => {
    const tie = weekVolume([set('costas', 100, 10), set('biceps', 100, 10)], []);
    expect(tie.groups.map((group) => group.name)).toEqual(['Bíceps', 'Costas']);
    const timedOnly = weekVolume([timed('abdomen', 60), timed('core', 50), timed('core', 40)], []);
    expect(timedOnly.timedGroups.map((group) => [group.name, group.seconds])).toEqual([
      ['Core', 90],
      ['Abdômen', 60],
    ]);
  });
});

describe('weekWorkDiff', () => {
  it('compares the kilograms as shown', () => {
    expect(weekWorkDiff(4_260_400, 4_259_600).direction).toBe('same');
    expect(weekWorkDiff(12_400_400, 11_249_600)).toEqual({
      direction: 'up',
      text: '1.150 kg',
      spoken: '1.150 kg a mais',
    });
    expect(weekWorkDiff(0, 300_000)).toEqual({
      direction: 'down',
      text: '300 kg',
      spoken: '300 kg a menos',
    });
  });
});

describe('the words about the week before', () => {
  const up = { direction: 'up', text: '1.440 kg', spoken: '1.440 kg a mais' } as const;
  const down = { direction: 'down', text: '300 kg', spoken: '300 kg a menos' } as const;
  const same = { direction: 'same', text: '=', spoken: 'igual' } as const;

  it('says what follows the arrow in the work card, for the whole week before', () => {
    expect(previousWeekNote(up, false)).toBe('que na semana anterior');
    expect(previousWeekNote(down, false)).toBe('que na semana anterior');
    expect(previousWeekNote(same, false)).toBe('igual à semana anterior');
    expect(previousWeekNote(null, false)).toBe('nenhum treino na semana anterior');
  });

  it('says "em 7 dias" when the comparison goes up to the same weekday', () => {
    expect(previousWeekNote(up, true)).toBe('em 7 dias');
    expect(previousWeekNote(down, true)).toBe('em 7 dias');
    expect(previousWeekNote(same, true)).toBe('igual a 7 dias atrás');
    expect(previousWeekNote(null, true)).toBe('nenhum treino 7 dias atrás');
  });

  it('speaks the difference against the week before', () => {
    expect(spokenAgainstPreviousWeek(down, false)).toBe('300 kg a menos que na semana anterior');
    expect(spokenAgainstPreviousWeek(up, false)).toBe('1.440 kg a mais que na semana anterior');
    expect(spokenAgainstPreviousWeek(same, false)).toBe('igual à semana anterior');
  });

  it('speaks the difference against 7 days before when the comparison goes up to the same weekday', () => {
    expect(spokenAgainstPreviousWeek(up, true)).toBe('1.440 kg a mais em 7 dias');
    expect(spokenAgainstPreviousWeek(down, true)).toBe('300 kg a menos em 7 dias');
    expect(spokenAgainstPreviousWeek(same, true)).toBe('igual a 7 dias atrás');
  });

  it('counts sets in the singular and the plural', () => {
    expect([setCountText(0), setCountText(1), setCountText(15)]).toEqual([
      '0 séries',
      '1 série',
      '15 séries',
    ]);
  });
});
