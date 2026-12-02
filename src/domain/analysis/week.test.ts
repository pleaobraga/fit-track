import {
  formatWeekRange,
  hasNextWeek,
  nextWeekChoice,
  previousWeekRange,
  shiftWeek,
  spokenWeekRange,
  weekCaption,
  weekEnd,
} from './week';

describe('shiftWeek and weekEnd', () => {
  it('moves a whole number of weeks, across a year end', () => {
    expect(shiftWeek('2026-11-30', -1)).toBe('2026-11-23');
    expect(shiftWeek('2025-12-29', 1)).toBe('2026-01-05');
    expect(shiftWeek('2026-01-05', -1)).toBe('2025-12-29');
  });

  it('ends the week on the Sunday', () => {
    expect(weekEnd('2026-11-30')).toBe('2026-12-06');
    expect(weekEnd('2026-02-23')).toBe('2026-03-01'); // 2026 is not a leap year
    expect(weekEnd('2025-12-29')).toBe('2026-01-04');
  });
});

describe('formatWeekRange and spokenWeekRange', () => {
  it('writes the abbreviated range without the dots', () => {
    expect(formatWeekRange('2026-11-30')).toBe('30 nov a 6 dez');
    expect(formatWeekRange('2026-04-27')).toBe('27 abr a 3 mai');
    expect(formatWeekRange('2025-12-29')).toBe('29 dez a 4 jan');
  });

  it('names the month once when the week fits in it', () => {
    expect(formatWeekRange('2026-12-07')).toBe('7 a 13 dez');
  });

  it('spells the range out for a screen reader', () => {
    expect(spokenWeekRange('2026-11-30')).toBe('30 de novembro a 6 de dezembro');
    expect(spokenWeekRange('2026-12-07')).toBe('7 a 13 de dezembro');
  });
});

describe('weekCaption', () => {
  it('calls the week of today this week, Sunday included', () => {
    expect(weekCaption('2026-11-30', '2026-12-02')).toBe('esta semana');
    expect(weekCaption('2026-11-30', '2026-12-06')).toBe('esta semana');
  });

  it('calls the week before it last week, from the Monday on', () => {
    expect(weekCaption('2026-11-30', '2026-12-07')).toBe('semana passada');
    expect(weekCaption('2025-12-22', '2026-01-02')).toBe('semana passada');
  });

  it('gives the year of the Thursday for an older week', () => {
    expect(weekCaption('2026-11-16', '2026-12-02')).toBe('2026');
    expect(weekCaption('2025-12-29', '2026-03-10')).toBe('2026');
    expect(weekCaption('2026-12-28', '2027-02-10')).toBe('2026');
  });
});

describe('hasNextWeek and nextWeekChoice', () => {
  it('has no later week from the week of today', () => {
    expect(hasNextWeek('2026-11-30', '2026-12-06')).toBe(false);
    expect(hasNextWeek('2026-11-30', '2026-12-07')).toBe(true);
    expect(hasNextWeek('2026-11-23', '2026-12-02')).toBe(true);
  });

  it('leads to the next Monday, or to null (following today) at the week of today', () => {
    expect(nextWeekChoice('2026-11-23', '2026-12-02')).toBeNull();
    expect(nextWeekChoice('2026-11-16', '2026-12-02')).toBe('2026-11-23');
    expect(nextWeekChoice('2026-11-30', '2026-12-02')).toBeNull();
  });
});

describe('previousWeekRange', () => {
  it('stops at the same weekday of the week before, for the week of today', () => {
    expect(previousWeekRange('2026-11-30', '2026-12-02')).toEqual({
      from: '2026-11-23',
      to: '2026-11-25',
      sameWeekday: true,
    });
  });

  it('is just the Monday on a Monday', () => {
    expect(previousWeekRange('2026-11-30', '2026-11-30')).toEqual({
      from: '2026-11-23',
      to: '2026-11-23',
      sameWeekday: true,
    });
  });

  it('compares up to the same weekday from Monday to Saturday', () => {
    const ranges = [
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
    ].map((today) => previousWeekRange('2026-11-30', today));
    expect(ranges.map((range) => range.sameWeekday)).toEqual([true, true, true, true, true, true]);
    expect(ranges.map((range) => range.to)).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
    ]);
  });

  it('takes the whole week before on a Sunday', () => {
    expect(previousWeekRange('2026-11-30', '2026-12-06')).toEqual({
      from: '2026-11-23',
      to: '2026-11-29',
      sameWeekday: false,
    });
  });

  it('takes the whole week before for a past week, whatever day today is', () => {
    expect(previousWeekRange('2026-11-23', '2026-12-02')).toEqual({
      from: '2026-11-16',
      to: '2026-11-22',
      sameWeekday: false,
    });
  });

  it('crosses a month change', () => {
    expect(previousWeekRange('2026-12-28', '2026-12-30')).toEqual({
      from: '2026-12-21',
      to: '2026-12-23',
      sameWeekday: true,
    });
    expect(previousWeekRange('2026-03-02', '2026-03-03')).toEqual({
      from: '2026-02-23',
      to: '2026-02-24',
      sameWeekday: true,
    });
  });

  it('crosses the new year', () => {
    expect(previousWeekRange('2026-12-28', '2027-01-01')).toEqual({
      from: '2026-12-21',
      to: '2026-12-25',
      sameWeekday: true,
    });
    expect(previousWeekRange('2025-12-29', '2026-01-01')).toEqual({
      from: '2025-12-22',
      to: '2025-12-25',
      sameWeekday: true,
    });
  });
});
