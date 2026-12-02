import {
  exercisePositions,
  exerciseStartedAt,
  firstDoneAt,
  ordinal,
  outsideLegend,
  positionChangeText,
  usualPosition,
} from './position';

const item = (key: string, listPosition: number, firstDoneAt: number | null) => ({
  key,
  listPosition,
  firstDoneAt,
});

describe('exercisePositions', () => {
  it('orders by the time of the first done set and leaves out what has none', () => {
    const positions = exercisePositions(
      [item('a', 0, 1000), item('b', 1, 500), item('c', 2, null), item('d', 3, 2000)],
      false,
    );
    expect(positions).toEqual(
      new Map([
        ['b', 1],
        ['a', 2],
        ['d', 3],
      ]),
    );
  });

  it('breaks a tie by the list order', () => {
    const positions = exercisePositions([item('b', 1, 900), item('a', 0, 900)], false);
    expect(positions).toEqual(
      new Map([
        ['a', 1],
        ['b', 2],
      ]),
    );
  });

  it('keeps the list order for a workout launched for a past day', () => {
    const positions = exercisePositions(
      [item('a', 0, 9000), item('b', 1, 1000), item('c', 2, null)],
      true,
    );
    expect(positions).toEqual(
      new Map([
        ['a', 1],
        ['b', 2],
      ]),
    );
  });
});

describe('firstDoneAt', () => {
  it('is the smallest completion time, ignoring sets not done', () => {
    expect(firstDoneAt([{ completedAt: null }, { completedAt: 700 }, { completedAt: 300 }])).toBe(
      300,
    );
  });

  it('is null when no set is done', () => {
    expect(firstDoneAt([{ completedAt: null }])).toBeNull();
    expect(firstDoneAt([])).toBeNull();
  });
});

describe('exerciseStartedAt', () => {
  const set = (kind: 'warmup' | 'work', completedAt: number | null) => ({ kind, completedAt });

  it('is the time of the first done set, warm-up included, once a work set is done', () => {
    expect(exerciseStartedAt([set('warmup', 300), set('work', 700), set('work', 900)])).toBe(300);
  });

  it('is null when only warm-up sets are done: the exercise was not done', () => {
    expect(exerciseStartedAt([set('warmup', 300), set('work', null)])).toBeNull();
    expect(exerciseStartedAt([set('warmup', 300)])).toBeNull();
  });

  it('is null when nothing is done', () => {
    expect(exerciseStartedAt([set('work', null)])).toBeNull();
    expect(exerciseStartedAt([])).toBeNull();
  });

  it('gives a warm-up-only exercise no position and does not push the others', () => {
    const positions = exercisePositions(
      [
        { key: 'a', listPosition: 0, firstDoneAt: exerciseStartedAt([set('warmup', 100)]) },
        {
          key: 'b',
          listPosition: 1,
          firstDoneAt: exerciseStartedAt([set('work', 200), set('work', 300)]),
        },
      ],
      false,
    );
    expect(positions).toEqual(new Map([['b', 1]]));
  });
});

describe('position wording', () => {
  it('writes the ordinal', () => {
    expect(ordinal(3)).toBe('3º');
  });

  it('writes the change of position', () => {
    expect(positionChangeText(3, 1)).toBe('mudou de 3º para 1º');
  });

  it('writes the legend of the bars outside the usual position', () => {
    expect(outsideLegend(1)).toBe('fora do 1º, a posição de sempre');
  });
});

describe('usualPosition', () => {
  it('is the most frequent position', () => {
    expect(usualPosition([1, 1, 3, 1, 3])).toBe(1);
  });

  it('breaks a tie in favour of the most recent item', () => {
    expect(usualPosition([3, 1])).toBe(1);
    expect(usualPosition([1, 3])).toBe(3);
    expect(usualPosition([1, 3, 3, 1])).toBe(1);
  });

  it('is null without positions', () => {
    expect(usualPosition([])).toBeNull();
  });
});
