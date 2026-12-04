import {
  dayColumnLabel,
  formatDate,
  formatDateTime,
  formatDayMonth,
  formatIsoDate,
  formatIsoDayMonth,
  formatLongDate,
  formatTime,
  formatTimeRange,
  parseIsoDate,
  todayIsoDate,
  weekdayName,
} from './dates';

describe('todayIsoDate', () => {
  it('uses the local date as yyyy-mm-dd', () => {
    expect(todayIsoDate(new Date(2026, 10, 30, 23, 59))).toBe('2026-11-30');
  });

  it('pads the month and the day', () => {
    expect(todayIsoDate(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
  });
});

describe('formatDate', () => {
  it('formats a timestamp as dd/mm/aaaa in local time', () => {
    expect(formatDate(new Date(2026, 8, 2, 18, 42).getTime())).toBe('02/09/2026');
  });
});

describe('formatDateTime', () => {
  it('formats a timestamp as dd/mm/aaaa, hh:mm in local time', () => {
    expect(formatDateTime(new Date(2026, 10, 22, 19, 5).getTime())).toBe('22/11/2026, 19:05');
  });
});

describe('formatIsoDate', () => {
  it('turns yyyy-mm-dd into dd/mm/aaaa', () => {
    expect(formatIsoDate('2026-11-30')).toBe('30/11/2026');
  });
});

describe('parseIsoDate', () => {
  it('reads yyyy-mm-dd as local midnight of that day', () => {
    const date = parseIsoDate('2026-01-05');
    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([
      2026, 0, 5, 0,
    ]);
  });
});

describe('formatLongDate', () => {
  it('writes the weekday, the day and the month in lowercase Portuguese', () => {
    expect(formatLongDate(new Date(2026, 10, 30))).toBe('segunda, 30 de novembro');
  });

  it('uses accented names', () => {
    expect(formatLongDate(new Date(2026, 2, 3))).toBe('terça, 3 de março');
  });
});

describe('formatDayMonth', () => {
  it('formats a timestamp as dd/mm in local time', () => {
    expect(formatDayMonth(new Date(2026, 10, 27, 18, 5).getTime())).toBe('27/11');
  });
});

describe('formatTime', () => {
  it('formats a timestamp as hh:mm with padding in local time', () => {
    expect(formatTime(new Date(2026, 10, 27, 8, 5).getTime())).toBe('08:05');
    expect(formatTime(new Date(2026, 10, 27, 18, 42).getTime())).toBe('18:42');
  });
});

describe('formatTimeRange', () => {
  it('separates start and end times with a dash', () => {
    const start = new Date(2026, 10, 27, 18, 5).getTime();
    const end = new Date(2026, 10, 27, 18, 42).getTime();
    expect(formatTimeRange(start, end)).toBe('18:05 – 18:42');
  });

  it('falls back to start time when end is null', () => {
    const start = new Date(2026, 10, 27, 18, 5).getTime();
    expect(formatTimeRange(start, null)).toBe('18:05 – 18:05');
  });
});

describe('weekdayName', () => {
  it('names the weekday in lowercase Portuguese', () => {
    expect(weekdayName(new Date(2026, 10, 27))).toBe('sexta');
  });

  it('covers the whole week, Sunday included', () => {
    const names = [0, 1, 2, 3, 4, 5, 6].map((offset) =>
      weekdayName(new Date(2026, 10, 30 + offset)),
    );
    expect(names).toEqual(['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']);
  });
});

describe('formatIsoDayMonth', () => {
  it('writes dd/mm from a yyyy-mm-dd day', () => {
    expect(formatIsoDayMonth('2026-11-26')).toBe('26/11');
    expect(formatIsoDayMonth('2026-01-05')).toBe('05/01');
  });
});

describe('dayColumnLabel', () => {
  it('says "hoje" for today’s workout and the dd/mm date for any other day', () => {
    expect(dayColumnLabel('2026-12-02', '2026-12-02')).toBe('hoje');
    expect(dayColumnLabel('2026-11-24', '2026-12-02')).toBe('24/11');
  });
});
