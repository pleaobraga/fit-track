import {
  hasCustomVariationName,
  variationMention,
  workoutShortTitle,
  workoutTitle,
  workoutTitleParts,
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

  it('is false for other routine names with the old automatic label, stored before it was shortened', () => {
    expect(
      hasCustomVariationName({
        routineName: 'Peito e costas',
        variationIndex: 1,
        variationLabel: 'Peito e costas 2',
        variationCount: 2,
      }),
    ).toBe(false);
  });

  it('is false for other routine names with the automatic label of today, the number alone', () => {
    expect(
      hasCustomVariationName({
        routineName: 'Peito e costas',
        variationIndex: 1,
        variationLabel: '2',
        variationCount: 2,
      }),
    ).toBe(false);
  });

  it('is true for a real custom name of such a routine', () => {
    expect(
      hasCustomVariationName({
        routineName: 'Peito e costas',
        variationIndex: 1,
        variationLabel: 'Foco costas',
        variationCount: 2,
      }),
    ).toBe(true);
  });

  it('knows the automatic label of a single variation in both forms', () => {
    const single = { routineName: 'Peito e costas', variationIndex: 0, variationCount: 1 };
    expect(hasCustomVariationName({ ...single, variationLabel: 'Peito e costas' })).toBe(false);
    expect(hasCustomVariationName({ ...single, variationLabel: '1' })).toBe(false);
    expect(hasCustomVariationName({ ...single, variationLabel: 'Pernas' })).toBe(true);
  });
});

describe('titles of a routine that is not "Ficha X"', () => {
  const base = { routineName: 'Peito e costas', variationIndex: 0, variationCount: 2 };
  const stored = { ...base, variationLabel: 'Peito e costas 1' };
  const fresh = { ...base, variationLabel: '1' };

  it('keeps the title of a workout stored with the old label', () => {
    expect(workoutTitle(stored)).toBe('Peito e costas, variação Peito e costas 1');
    expect(variationMention(stored)).toBe('variação Peito e costas 1');
    expect(workoutShortTitle(stored)).toBe('Peito e costas 1');
  });

  it('reads "variação 1" for a workout stored with the number alone', () => {
    expect(workoutTitle(fresh)).toBe('Peito e costas, variação 1');
    expect(variationMention(fresh)).toBe('variação 1');
    // The short title still names the routine: "1" alone would say nothing.
    expect(workoutShortTitle(fresh)).toBe('Peito e costas 1');
  });

  it('keeps just the routine name for a single variation, in both forms, and adds only a given name', () => {
    const single = { routineName: 'Peito e costas', variationIndex: 0, variationCount: 1 };
    expect(workoutTitle({ ...single, variationLabel: 'Peito e costas' })).toBe('Peito e costas');
    expect(workoutTitle({ ...single, variationLabel: '1' })).toBe('Peito e costas');
    expect(workoutShortTitle({ ...single, variationLabel: '1' })).toBe('Peito e costas');
    expect(workoutTitle({ ...single, variationLabel: 'Pernas' })).toBe('Peito e costas, Pernas');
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

describe('workoutTitleParts', () => {
  it('gives the routine name and the label of an automatic variation, without "variação"', () => {
    expect(
      workoutTitleParts({
        routineName: 'Ficha A',
        variationIndex: 0,
        variationLabel: 'A1',
        variationCount: 2,
      }),
    ).toEqual({ name: 'Ficha A', variation: 'A1' });
  });

  it('gives the custom name of a variation as it is', () => {
    expect(
      workoutTitleParts({
        routineName: 'Ficha A',
        variationIndex: 1,
        variationLabel: 'Inferiores',
        variationCount: 2,
      }),
    ).toEqual({ name: 'Ficha A', variation: 'Inferiores' });
  });

  it('gives no variation for a routine with a single one, and the custom name when it has one', () => {
    expect(
      workoutTitleParts({
        routineName: 'Ficha C',
        variationIndex: 0,
        variationLabel: 'C',
        variationCount: 1,
      }),
    ).toEqual({ name: 'Ficha C', variation: null });
    expect(
      workoutTitleParts({
        routineName: 'Ficha C',
        variationIndex: 0,
        variationLabel: 'Pernas',
        variationCount: 1,
      }),
    ).toEqual({ name: 'Ficha C', variation: 'Pernas' });
  });

  it('keeps a routine name with a comma whole', () => {
    expect(
      workoutTitleParts({
        routineName: 'Peito, ombro e tríceps',
        variationIndex: 0,
        variationLabel: 'Peito, ombro e tríceps',
        variationCount: 1,
      }),
    ).toEqual({ name: 'Peito, ombro e tríceps', variation: null });
    expect(
      workoutTitleParts({
        routineName: 'Peito, ombro e tríceps',
        variationIndex: 1,
        variationLabel: 'Leve, sem ombro',
        variationCount: 2,
      }),
    ).toEqual({ name: 'Peito, ombro e tríceps', variation: 'Leve, sem ombro' });
  });
});
