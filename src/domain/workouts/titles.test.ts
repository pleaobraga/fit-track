import {
  hasCustomVariationName,
  variationMention,
  workoutShortTitle,
  workoutTitle,
} from './titles';

describe('workoutTitle', () => {
  it('names the variation when the routine has more than one', () => {
    expect(
      workoutTitle({
        routineName: 'Ficha A',
        variationIndex: 0,
        variationLabel: 'A1',
        variationCount: 2,
      }),
    ).toBe('Ficha A, variação A1');
  });

  it('uses only the routine name when there is a single variation', () => {
    expect(
      workoutTitle({
        routineName: 'Ficha C',
        variationIndex: 0,
        variationLabel: 'C',
        variationCount: 1,
      }),
    ).toBe('Ficha C');
  });
});

describe('workoutShortTitle', () => {
  it('shortens "Ficha X" names to "Ficha X1" with several variations', () => {
    expect(
      workoutShortTitle({
        routineName: 'Ficha B',
        variationIndex: 0,
        variationLabel: 'B1',
        variationCount: 2,
      }),
    ).toBe('Ficha B1');
  });

  it('uses the variation label itself for other names', () => {
    expect(
      workoutShortTitle({
        routineName: 'Peito e costas',
        variationIndex: 1,
        variationLabel: 'Peito e costas 2',
        variationCount: 2,
      }),
    ).toBe('Peito e costas 2');
  });

  it('uses the routine name when there is a single variation', () => {
    expect(
      workoutShortTitle({
        routineName: 'Ficha C',
        variationIndex: 0,
        variationLabel: 'C',
        variationCount: 1,
      }),
    ).toBe('Ficha C');
  });
});

const custom = {
  routineName: 'Ficha A',
  variationIndex: 0,
  variationLabel: 'Foco peito',
  variationCount: 2,
};
const automatic = {
  routineName: 'Ficha A',
  variationIndex: 1,
  variationLabel: 'A2',
  variationCount: 2,
};

describe('hasCustomVariationName', () => {
  it('is true when the label of the day is not the automatic one', () => {
    expect(hasCustomVariationName(custom)).toBe(true);
  });

  it('is false for the automatic label, so an old workout keeps its title', () => {
    expect(hasCustomVariationName(automatic)).toBe(false);
  });

  it('is false for other routine names with the automatic label', () => {
    expect(
      hasCustomVariationName({
        routineName: 'Peito e costas',
        variationIndex: 1,
        variationLabel: 'Peito e costas 2',
        variationCount: 2,
      }),
    ).toBe(false);
  });
});

describe('variationMention', () => {
  it('says "variação" before an automatic label', () => {
    expect(variationMention(automatic)).toBe('variação A2');
  });

  it('is the name itself for a custom name', () => {
    expect(variationMention(custom)).toBe('Foco peito');
  });
});

describe('titles with a custom variation name', () => {
  it('puts the name after the routine name, without "variação"', () => {
    expect(workoutTitle(custom)).toBe('Ficha A, Foco peito');
  });

  it('uses the same text as the short title', () => {
    expect(workoutShortTitle(custom)).toBe('Ficha A, Foco peito');
  });

  it('also names a single variation that was given a name', () => {
    const single = {
      ...custom,
      routineName: 'Ficha C',
      variationLabel: 'Pernas',
      variationCount: 1,
    };
    expect(workoutTitle(single)).toBe('Ficha C, Pernas');
    expect(workoutShortTitle(single)).toBe('Ficha C, Pernas');
    expect(variationMention(single)).toBe('Pernas');
  });

  it('keeps only the routine name for a single variation with the automatic label', () => {
    const single = { variationIndex: 0, variationCount: 1 };
    const fichaC = { ...single, routineName: 'Ficha C', variationLabel: 'C' };
    const other = { ...single, routineName: 'Peito e costas', variationLabel: 'Peito e costas' };
    expect(workoutTitle(fichaC)).toBe('Ficha C');
    expect(workoutShortTitle(fichaC)).toBe('Ficha C');
    expect(workoutTitle(other)).toBe('Peito e costas');
    expect(workoutShortTitle(other)).toBe('Peito e costas');
  });
});
