import {
  clampSetSeconds,
  elapsedSeconds,
  formatSetTime,
  formatTableTime,
  MAX_SET_SECONDS,
  MIN_SET_SECONDS,
  TIME_STEP_SECONDS,
} from './measure';

describe('measure', () => {
  it('keeps the limits of a timed set', () => {
    expect(MIN_SET_SECONDS).toBe(1);
    expect(MAX_SET_SECONDS).toBe(5999);
    expect(TIME_STEP_SECONDS).toBe(5);
  });

  it('writes a time in words, as the set card does', () => {
    expect(formatSetTime(45)).toBe('45 s');
    expect(formatSetTime(70)).toBe('1 min 10 s');
    expect(formatSetTime(120)).toBe('2 min');
  });

  it('writes a time for the table: seconds under a minute, minutes and seconds after', () => {
    expect(formatTableTime(50)).toBe('50 s');
    expect(formatTableTime(59)).toBe('59 s');
    expect(formatTableTime(60)).toBe('1:00');
    expect(formatTableTime(70)).toBe('1:10');
    expect(formatTableTime(5999)).toBe('99:59');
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
