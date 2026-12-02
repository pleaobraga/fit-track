import { convertLoad, LOAD_TYPE_WORDS, workLoadGrams } from './loadType';

describe('convertLoad', () => {
  it.each([
    [20_000, 'per_side', 'total', 40_000],
    [40_000, 'total', 'per_side', 20_000],
    [17_500, 'total', 'per_side', 8_800], // 8,75 goes up to 8,8
    [62_500, 'total', 'per_side', 31_300],
    [8_800, 'per_side', 'total', 17_600],
    [600_000, 'per_side', 'total', 999_900], // capped at the heaviest load a set records
    [0, 'total', 'per_side', 0],
    [17_500, 'total', 'total', 17_500],
    [17_500, 'per_side', 'per_side', 17_500],
  ] as const)('converts %i g from %s to %s into %i g', (grams, from, to, expected) => {
    expect(convertLoad(grams, from, to)).toBe(expected);
  });
});

describe('workLoadGrams', () => {
  it('counts a load recorded per side twice and a total once', () => {
    expect(workLoadGrams(20_000, 'per_side')).toBe(40_000);
    expect(workLoadGrams(20_000, 'total')).toBe(20_000);
  });

  it('never caps the work', () => {
    expect(workLoadGrams(600_000, 'per_side')).toBe(1_200_000);
  });
});

describe('LOAD_TYPE_WORDS', () => {
  it('names each type the way the screens do', () => {
    expect(LOAD_TYPE_WORDS).toEqual({ total: 'peso total', per_side: 'cada lado' });
  });
});
