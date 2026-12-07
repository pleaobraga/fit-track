import { formatClock, formatClockTime, formatHoursMinutes, formatSeconds } from '@/domain/duration';

describe('formatSeconds', () => {
  it('formats minutes and seconds', () => {
    expect(formatSeconds(90)).toBe('1 min 30 s');
  });

  it('omits seconds when they are zero', () => {
    expect(formatSeconds(120)).toBe('2 min');
  });

  it('formats under a minute as seconds only', () => {
    expect(formatSeconds(45)).toBe('45 s');
  });

  it('formats zero', () => {
    expect(formatSeconds(0)).toBe('0 s');
  });

  it('keeps an hour or more in minutes', () => {
    expect(formatSeconds(3600)).toBe('60 min');
    expect(formatSeconds(3725)).toBe('62 min 5 s');
  });
});

describe('formatClockTime', () => {
  it('writes minutes and seconds with two digits each', () => {
    expect(formatClockTime(90)).toBe('01:30');
    expect(formatClockTime(30)).toBe('00:30');
    expect(formatClockTime(45)).toBe('00:45');
    expect(formatClockTime(60)).toBe('01:00');
    expect(formatClockTime(180)).toBe('03:00');
    expect(formatClockTime(5)).toBe('00:05');
    expect(formatClockTime(600)).toBe('10:00');
  });
});

describe('formatClock', () => {
  it('shows minutes and two-digit seconds', () => {
    expect(formatClock(90)).toBe('1:30');
    expect(formatClock(125)).toBe('2:05');
  });

  it('keeps a zero seconds part', () => {
    expect(formatClock(120)).toBe('2:00');
  });
});

describe('formatHoursMinutes', () => {
  it('writes hours and minutes with two digits each', () => {
    expect(formatHoursMinutes(0)).toBe('00:00');
    expect(formatHoursMinutes(59)).toBe('00:00');
    expect(formatHoursMinutes(60)).toBe('00:01');
    expect(formatHoursMinutes(25 * 60)).toBe('00:25');
    expect(formatHoursMinutes(60 * 60)).toBe('01:00');
    expect(formatHoursMinutes(75 * 60 + 40)).toBe('01:15');
  });

  it('clamps negative durations to 00:00', () => {
    expect(formatHoursMinutes(-30)).toBe('00:00');
  });
});
