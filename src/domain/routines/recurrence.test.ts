import { describeRecurrence, variationLabel } from '@/domain/routines/recurrence';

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
    expect(variationLabel('Ficha A', 0, 2)).toBe('A1');
    expect(variationLabel('Ficha A', 1, 2)).toBe('A2');
  });

  it('uses the whole name followed by a space and the number otherwise', () => {
    expect(variationLabel('Peito e ombro', 1, 2)).toBe('Peito e ombro 2');
  });

  it('omits the number with a single variation', () => {
    expect(variationLabel('Ficha C', 0, 1)).toBe('C');
    expect(variationLabel('Peito e ombro', 0, 1)).toBe('Peito e ombro');
  });

  it('accepts up to three characters after "Ficha "', () => {
    expect(variationLabel('Ficha ABC', 0, 2)).toBe('ABC1');
  });

  it('uses the whole name when the text after "Ficha " is longer than three characters', () => {
    expect(variationLabel('Ficha pesada', 0, 2)).toBe('Ficha pesada 1');
    expect(variationLabel('Ficha pesada', 0, 1)).toBe('Ficha pesada');
  });

  it('ignores whitespace around the name', () => {
    expect(variationLabel('Ficha A ', 0, 2)).toBe('A1');
    expect(variationLabel('  Ficha B', 1, 2)).toBe('B2');
    expect(variationLabel(' Ficha C ', 0, 1)).toBe('C');
    expect(variationLabel(' Peito e ombro ', 1, 2)).toBe('Peito e ombro 2');
    expect(variationLabel('Peito e ombro  ', 0, 1)).toBe('Peito e ombro');
  });
});
