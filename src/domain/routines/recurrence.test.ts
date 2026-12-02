import {
  automaticVariationLabel,
  describeRecurrence,
  draftVariationLabels,
  legacyAutomaticVariationLabel,
  normalizeVariationName,
  showsVariations,
  variationLabel,
} from '@/domain/routines/recurrence';

describe('describeRecurrence', () => {
  it('describes rest days as every N+1 days', () => {
    expect(describeRecurrence({ type: 'rest_days', restDays: 3 })).toBe('a cada 4 dias');
    expect(describeRecurrence({ type: 'rest_days', restDays: 1 })).toBe('a cada 2 dias');
  });

  it('describes zero rest days as every day', () => {
    expect(describeRecurrence({ type: 'rest_days', restDays: 0 })).toBe('todo dia');
  });

  it('uses the full name for a single weekday', () => {
    const names = [
      'toda segunda',
      'toda terça',
      'toda quarta',
      'toda quinta',
      'toda sexta',
      'todo sábado',
      'todo domingo',
    ];
    names.forEach((expected, index) => {
      expect(describeRecurrence({ type: 'weekdays', weekdays: [index + 1] })).toBe(expected);
    });
  });

  it('joins several weekdays with commas and a final "e"', () => {
    expect(describeRecurrence({ type: 'weekdays', weekdays: [1, 3, 5] })).toBe(
      'toda seg, qua e sex',
    );
    expect(describeRecurrence({ type: 'weekdays', weekdays: [2, 4] })).toBe('toda ter e qui');
  });

  it('agrees "todo" with a weekend first day', () => {
    expect(describeRecurrence({ type: 'weekdays', weekdays: [6, 7] })).toBe('todo sáb e dom');
  });

  it('sorts weekdays and ignores duplicates', () => {
    expect(describeRecurrence({ type: 'weekdays', weekdays: [5, 1, 3, 3] })).toBe(
      'toda seg, qua e sex',
    );
  });

  it('describes all seven weekdays as every day', () => {
    expect(describeRecurrence({ type: 'weekdays', weekdays: [7, 6, 5, 4, 3, 2, 1] })).toBe(
      'todo dia',
    );
  });
});

describe('variationLabel', () => {
  it('uses the short suffix of "Ficha X" followed by the number', () => {
    expect(variationLabel('Ficha A', 0, 2, null)).toBe('A1');
    expect(variationLabel('Ficha A', 1, 2, null)).toBe('A2');
  });

  it('is only the number for a name that is not "Ficha X"', () => {
    expect(variationLabel('Peito e ombro', 0, 2, null)).toBe('1');
    expect(variationLabel('Peito e ombro', 1, 2, null)).toBe('2');
  });

  it('is "1" for a single variation of another name, and the letter alone for "Ficha X"', () => {
    expect(variationLabel('Ficha C', 0, 1, null)).toBe('C');
    expect(variationLabel('Peito e ombro', 0, 1, null)).toBe('1');
  });

  it('accepts up to three characters after "Ficha "', () => {
    expect(variationLabel('Ficha ABC', 0, 2, null)).toBe('ABC1');
  });

  it('is only the number when the text after "Ficha " is longer than three characters', () => {
    expect(variationLabel('Ficha pesada', 0, 2, null)).toBe('1');
    expect(variationLabel('Ficha pesada', 0, 1, null)).toBe('1');
  });

  it('ignores whitespace around the name', () => {
    expect(variationLabel('Ficha A ', 0, 2, null)).toBe('A1');
    expect(variationLabel('  Ficha B', 1, 2, null)).toBe('B2');
    expect(variationLabel(' Ficha C ', 0, 1, null)).toBe('C');
    expect(variationLabel(' Peito e ombro ', 1, 2, null)).toBe('2');
    expect(variationLabel('Peito e ombro  ', 0, 1, null)).toBe('1');
  });
});

describe('automaticVariationLabel', () => {
  it('numbers the variations of other routine names, with the number alone', () => {
    expect(automaticVariationLabel('Ficha Teste', 1, 2)).toBe('2');
  });

  it('uses the short label of "Ficha X" names', () => {
    expect(automaticVariationLabel('Ficha A', 0, 2)).toBe('A1');
  });
});

describe('legacyAutomaticVariationLabel', () => {
  it('is the label old workouts stored: the whole name and the number for other names', () => {
    expect(legacyAutomaticVariationLabel('Peito e ombro', 0, 2)).toBe('Peito e ombro 1');
    expect(legacyAutomaticVariationLabel(' Peito e ombro ', 1, 2)).toBe('Peito e ombro 2');
    expect(legacyAutomaticVariationLabel('Peito e ombro', 0, 1)).toBe('Peito e ombro');
    expect(legacyAutomaticVariationLabel('Ficha pesada', 0, 2)).toBe('Ficha pesada 1');
  });

  it('is the label of today for "Ficha X" names', () => {
    expect(legacyAutomaticVariationLabel('Ficha A', 1, 2)).toBe('A2');
    expect(legacyAutomaticVariationLabel('Ficha C', 0, 1)).toBe('C');
  });
});

describe('variationLabel with a custom name', () => {
  it('is the name when there is one', () => {
    expect(variationLabel('Ficha A', 0, 2, 'Foco peito')).toBe('Foco peito');
  });

  it('is the automatic label without a name', () => {
    expect(variationLabel('Ficha A', 0, 2, null)).toBe('A1');
  });
});

describe('draftVariationLabels', () => {
  it('labels each variation, named or not', () => {
    expect(
      draftVariationLabels({
        name: 'Ficha A',
        variations: [{ name: 'Foco peito', exercises: [] }, { exercises: [] }],
      }),
    ).toEqual(['Foco peito', 'A2']);
  });
});

describe('normalizeVariationName', () => {
  it('turns the automatic label into no name, even with stray spaces', () => {
    expect(normalizeVariationName('  A1 ', 'Ficha A', 0, 2)).toBeNull();
  });

  it('cleans spaces of a typed name', () => {
    expect(normalizeVariationName('Foco  peito ', 'Ficha A', 0, 2)).toBe('Foco peito');
  });

  it('keeps an emptied field as an empty name, so validation can ask for one', () => {
    expect(normalizeVariationName('', 'Ficha A', 0, 2)).toBe('');
    expect(normalizeVariationName('   ', 'Ficha A', 0, 2)).toBe('');
  });

  it('gives no name when nothing was typed', () => {
    expect(normalizeVariationName(undefined, 'Ficha A', 0, 2)).toBeNull();
    expect(normalizeVariationName(null, 'Ficha A', 0, 2)).toBeNull();
  });

  it('gives no name for the number alone of a routine that is not "Ficha X"', () => {
    expect(normalizeVariationName('1', 'Peito e ombro', 0, 2)).toBeNull();
    expect(normalizeVariationName('2', 'Peito e ombro', 0, 2)).toBe('2');
  });

  it('keeps the old automatic label as an ordinary custom name now', () => {
    expect(normalizeVariationName('Peito e ombro 1', 'Peito e ombro', 0, 2)).toBe(
      'Peito e ombro 1',
    );
  });

  it('keeps the automatic label of another variation as a name', () => {
    expect(normalizeVariationName('A2', 'Ficha A', 0, 2)).toBe('A2');
  });
});

describe('showsVariations', () => {
  const v = (name: string | null) => ({ name, exercises: [] });

  it('hides the variations of a single one with no name', () => {
    expect(showsVariations({ name: 'Ficha C', variations: [{ exercises: [] }] })).toBe(false);
    expect(showsVariations({ name: 'Ficha C', variations: [v(null)] })).toBe(false);
  });

  it('does not count the automatic label typed as a name', () => {
    expect(showsVariations({ name: 'Ficha C', variations: [v('C')] })).toBe(false);
    expect(showsVariations({ name: 'Peito e ombro', variations: [v('1')] })).toBe(false);
  });

  it('shows the variations of a single one with its own name', () => {
    expect(showsVariations({ name: 'Ficha C', variations: [v('Foco peito')] })).toBe(true);
  });

  it('shows the variations when there is more than one', () => {
    expect(showsVariations({ name: 'Ficha A', variations: [v(null), v(null)] })).toBe(true);
  });
});
