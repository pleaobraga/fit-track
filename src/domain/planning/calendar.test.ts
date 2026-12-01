import {
  addDays,
  addMonths,
  formatDayTitle,
  formatMonthTitle,
  formatWeekTitle,
  isoWeekday,
  mondayOf,
  MONTH_ABBREVIATIONS,
  monthGrid,
  relativeDayLabel,
  routineLetter,
  shortWeekday,
  weekDays,
} from './calendar';

describe('addDays', () => {
  it('moves forward and backward across month and year ends', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('returns the same day for zero and handles long spans', () => {
    expect(addDays('2026-11-30', 0)).toBe('2026-11-30');
    expect(addDays('2026-01-01', 365)).toBe('2027-01-01');
  });

  it('counts whole calendar days across daylight-saving changes', () => {
    // Walk every day of two years: each step must add exactly one calendar day.
    let iso = '2025-01-01';
    for (let i = 0; i < 730; i += 1) {
      const next = addDays(iso, 1);
      const expected = new Date(2025, 0, 1 + i + 1);
      const month = String(expected.getMonth() + 1).padStart(2, '0');
      const day = String(expected.getDate()).padStart(2, '0');
      expect(next).toBe(`${expected.getFullYear()}-${month}-${day}`);
      iso = next;
    }
  });
});

describe('isoWeekday', () => {
  it('numbers Monday as 1 and Sunday as 7', () => {
    expect(isoWeekday('2026-11-30')).toBe(1);
    expect(isoWeekday('2026-12-03')).toBe(4);
    expect(isoWeekday('2026-12-06')).toBe(7);
  });
});

describe('mondayOf', () => {
  it('returns the Monday of the week of a day', () => {
    expect(mondayOf('2026-12-06')).toBe('2026-11-30');
    expect(mondayOf('2026-11-30')).toBe('2026-11-30');
    expect(mondayOf('2026-12-03')).toBe('2026-11-30');
  });
});

describe('weekDays', () => {
  it('lists the seven days, Monday to Sunday', () => {
    expect(weekDays('2026-12-03')).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
  });
});

describe('monthGrid', () => {
  it('starts on the Monday of the first day and ends on the Sunday of the last day', () => {
    // November 2026: the 1st is a Sunday, so the grid starts on Monday 26 October.
    const grid = monthGrid(2026, 11);
    expect(grid[0]?.[0]).toBe('2026-10-26');
    expect(grid).toHaveLength(6);
    expect(grid[5]?.[6]).toBe('2026-12-06');
  });

  it('has four weeks when February starts on a Monday and has 28 days', () => {
    const grid = monthGrid(2027, 2);
    expect(grid).toHaveLength(4);
    expect(grid[0]?.[0]).toBe('2027-02-01');
    expect(grid[3]?.[6]).toBe('2027-02-28');
  });

  it('has five weeks for a regular month', () => {
    // December 2026: Tuesday 1st to Thursday 31st.
    const grid = monthGrid(2026, 12);
    expect(grid).toHaveLength(5);
    expect(grid[0]?.[0]).toBe('2026-11-30');
    expect(grid[4]?.[6]).toBe('2027-01-03');
  });

  it('always has seven days per week', () => {
    for (const week of monthGrid(2026, 11)) {
      expect(week).toHaveLength(7);
    }
  });

  it('works for January, after a year change', () => {
    const grid = monthGrid(2027, 1);
    expect(grid[0]?.[0]).toBe('2026-12-28');
    expect(grid[grid.length - 1]?.[6]).toBe('2027-01-31');
  });
});

describe('formatWeekTitle', () => {
  it('shows both months when the week crosses a month', () => {
    expect(formatWeekTitle('2026-11-30')).toBe('30 de nov. a 6 de dez.');
  });

  it('shows the month once when the week fits in one month', () => {
    expect(formatWeekTitle('2026-12-07')).toBe('7 a 13 de dez.');
  });

  it('uses the abbreviation of every month', () => {
    expect(formatWeekTitle('2026-01-05')).toBe('5 a 11 de jan.');
    expect(formatWeekTitle('2026-02-02')).toBe('2 a 8 de fev.');
    expect(formatWeekTitle('2026-03-02')).toBe('2 a 8 de mar.');
    expect(formatWeekTitle('2026-04-06')).toBe('6 a 12 de abr.');
    expect(formatWeekTitle('2026-05-04')).toBe('4 a 10 de mai.');
    expect(formatWeekTitle('2026-06-01')).toBe('1 a 7 de jun.');
    expect(formatWeekTitle('2026-07-06')).toBe('6 a 12 de jul.');
    expect(formatWeekTitle('2026-08-03')).toBe('3 a 9 de ago.');
    expect(formatWeekTitle('2026-09-07')).toBe('7 a 13 de set.');
    expect(formatWeekTitle('2026-10-05')).toBe('5 a 11 de out.');
  });

  it('crosses a year end', () => {
    expect(formatWeekTitle('2026-12-28')).toBe('28 de dez. a 3 de jan.');
  });
});

describe('formatMonthTitle', () => {
  it('writes the month in full and the year', () => {
    expect(formatMonthTitle(2026, 11)).toBe('novembro de 2026');
    expect(formatMonthTitle(2027, 3)).toBe('março de 2027');
  });
});

describe('formatDayTitle', () => {
  it('writes the weekday, the day and the month in full', () => {
    expect(formatDayTitle('2026-11-26')).toBe('quinta, 26 de novembro');
  });
});

describe('shortWeekday', () => {
  it('abbreviates every weekday to three letters', () => {
    expect(shortWeekday('2026-11-30')).toBe('seg');
    expect(shortWeekday('2026-12-01')).toBe('ter');
    expect(shortWeekday('2026-12-02')).toBe('qua');
    expect(shortWeekday('2026-12-03')).toBe('qui');
    expect(shortWeekday('2026-12-04')).toBe('sex');
    expect(shortWeekday('2026-12-05')).toBe('sáb');
    expect(shortWeekday('2026-12-06')).toBe('dom');
  });
});

describe('routineLetter', () => {
  it('uses the part after "Ficha" when it has one to three characters', () => {
    expect(routineLetter('Ficha A')).toBe('A');
    expect(routineLetter('Ficha AB')).toBe('AB');
    expect(routineLetter('Ficha ABC')).toBe('ABC');
  });

  it('uses the first letter, in capital, for any other name', () => {
    expect(routineLetter('peito e costas')).toBe('P');
    expect(routineLetter('Ficha ABCD')).toBe('F');
    expect(routineLetter('Ficha de pernas')).toBe('F');
    expect(routineLetter('Pernas')).toBe('P');
  });

  it('ignores spaces around the name', () => {
    expect(routineLetter('  Ficha B ')).toBe('B');
    expect(routineLetter('  ombros')).toBe('O');
  });
});

describe('relativeDayLabel', () => {
  it('says "hoje" and "amanhã"', () => {
    expect(relativeDayLabel('2026-11-30', '2026-11-30')).toBe('hoje');
    expect(relativeDayLabel('2026-12-01', '2026-11-30')).toBe('amanhã');
  });

  it('names the weekday from two to six days ahead', () => {
    expect(relativeDayLabel('2026-12-02', '2026-11-30')).toBe('quarta');
    expect(relativeDayLabel('2026-12-03', '2026-11-30')).toBe('quinta');
    expect(relativeDayLabel('2026-12-06', '2026-11-30')).toBe('domingo');
  });

  it('uses dd/mm from seven days ahead on', () => {
    expect(relativeDayLabel('2026-12-07', '2026-11-30')).toBe('07/12');
    expect(relativeDayLabel('2026-12-12', '2026-11-30')).toBe('12/12');
  });

  it('uses dd/mm for days in the past', () => {
    expect(relativeDayLabel('2026-11-29', '2026-11-30')).toBe('29/11');
  });

  it('counts calendar days across a month and a year end', () => {
    expect(relativeDayLabel('2027-01-01', '2026-12-31')).toBe('amanhã');
    expect(relativeDayLabel('2027-01-02', '2026-12-31')).toBe('sábado');
  });
});

describe('addMonths', () => {
  it('keeps the day of the month and moves across year ends', () => {
    expect(addMonths('2026-11-15', 1)).toBe('2026-12-15');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15');
    expect(addMonths('2026-12-01', -6)).toBe('2026-06-01');
    expect(addMonths('2026-11-26', 0)).toBe('2026-11-26');
  });

  it('falls on the last day of a shorter month', () => {
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
    expect(addMonths('2028-03-31', -1)).toBe('2028-02-29');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-08-31', -3)).toBe('2026-05-31');
    expect(addMonths('2026-12-31', -1)).toBe('2026-11-30');
  });
});

describe('MONTH_ABBREVIATIONS', () => {
  it('lists the twelve abbreviations, January first', () => {
    expect(MONTH_ABBREVIATIONS).toHaveLength(12);
    expect(MONTH_ABBREVIATIONS[0]).toBe('jan.');
    expect(MONTH_ABBREVIATIONS[11]).toBe('dez.');
  });
});
