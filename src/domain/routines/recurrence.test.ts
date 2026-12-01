import {
  automaticVariationLabel,
  describeRecurrence,
  draftVariationLabels,
  normalizeVariationName,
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

  it('uses the whole name followed by a space and the number otherwise', () => {
    expect(variationLabel('Peito e ombro', 1, 2, null)).toBe('Peito e ombro 2');
  });

  it('omits the number with a single variation', () => {
    expect(variationLabel('Ficha C', 0, 1, null)).toBe('C');
    expect(variationLabel('Peito e ombro', 0, 1, null)).toBe('Peito e ombro');
  });

  it('accepts up to three characters after "Ficha "', () => {
    expect(variationLabel('Ficha ABC', 0, 2, null)).toBe('ABC1');
  });

  it('uses the whole name when the text after "Ficha " is longer than three characters', () => {
    expect(variationLabel('Ficha pesada', 0, 2, null)).toBe('Ficha pesada 1');
    expect(variationLabel('Ficha pesada', 0, 1, null)).toBe('Ficha pesada');
  });

  it('ignores whitespace around the name', () => {
    expect(variationLabel('Ficha A ', 0, 2, null)).toBe('A1');
    expect(variationLabel('  Ficha B', 1, 2, null)).toBe('B2');
    expect(variationLabel(' Ficha C ', 0, 1, null)).toBe('C');
    expect(variationLabel(' Peito e ombro ', 1, 2, null)).toBe('Peito e ombro 2');
    expect(variationLabel('Peito e ombro  ', 0, 1, null)).toBe('Peito e ombro');
  });
});

describe('automaticVariationLabel', () => {
  it('numbers the variations of other routine names', () => {
    expect(automaticVariationLabel('Ficha Teste', 1, 2)).toBe('Ficha Teste 2');
  });

  it('uses the short label of "Ficha X" names', () => {
    expect(automaticVariationLabel('Ficha A', 0, 2)).toBe('A1');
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

  it('keeps the automatic label of another variation as a name', () => {
    expect(normalizeVariationName('A2', 'Ficha A', 0, 2)).toBe('A2');
  });
});
