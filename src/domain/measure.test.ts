import {
  clampSetSeconds,
  elapsedSeconds,
  formatSetTime,
  MAX_SET_SECONDS,
  MIN_SET_SECONDS,
  spokenSetTime,
  TIME_STEP_SECONDS,
} from './measure';

describe('measure', () => {
  it('keeps the limits of a timed set', () => {
    expect(MIN_SET_SECONDS).toBe(1);
    expect(MAX_SET_SECONDS).toBe(5999);
    expect(TIME_STEP_SECONDS).toBe(5);
  });

  it('writes a time as the stopwatch does: minutes and two-digit seconds, no unit', () => {
    expect(formatSetTime(15)).toBe('0:15');
    expect(formatSetTime(45)).toBe('0:45');
    expect(formatSetTime(59)).toBe('0:59');
    expect(formatSetTime(60)).toBe('1:00');
    expect(formatSetTime(62)).toBe('1:02');
    expect(formatSetTime(78)).toBe('1:18');
    expect(formatSetTime(120)).toBe('2:00');
    expect(formatSetTime(5999)).toBe('99:59');
  });

  it('lets the minutes of a sum of times pass 59', () => {
    expect(formatSetTime(750)).toBe('12:30');
    expect(formatSetTime(4500)).toBe('75:00');
  });

  it('says a time in words for a screen reader, never as a clock', () => {
    expect(spokenSetTime(45)).toBe('45 s');
    expect(spokenSetTime(62)).toBe('1 min 2 s');
    expect(spokenSetTime(120)).toBe('2 min');
  });

  it('clamps a time to whole seconds within the limits', () => {
    expect(clampSetSeconds(0)).toBe(1);
    expect(clampSetSeconds(-5)).toBe(1);
    expect(clampSetSeconds(7200)).toBe(5999);
    expect(clampSetSeconds(45)).toBe(45);
    expect(clampSetSeconds(45.7)).toBe(45);
  });

  it('counts whole seconds of the stopwatch and never goes negative', () => {
    expect(elapsedSeconds(1_000, 33_999)).toBe(32);
    expect(elapsedSeconds(1_000, 34_000)).toBe(33);
    expect(elapsedSeconds(5_000, 1_000)).toBe(0);
  });
});
