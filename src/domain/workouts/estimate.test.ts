import { estimateSeconds, formatEstimate, formatMinutes } from './estimate';

describe('estimateSeconds', () => {
  it('adds the set time and the rests between sets (90 s rest)', () => {
    expect(estimateSeconds(20, 60, 90)).toBe(2910);
  });

  it('adds the set time and the rests between sets (120 s rest)', () => {
    expect(estimateSeconds(20, 60, 120)).toBe(3480);
  });

  it('is zero without sets', () => {
    expect(estimateSeconds(0, 60, 120)).toBe(0);
  });

  it('has no rest with a single set', () => {
    expect(estimateSeconds(1, 60, 120)).toBe(60);
  });
});

describe('formatMinutes', () => {
  it('rounds to the nearest minute', () => {
    expect(formatMinutes(2910)).toBe('49 min');
    expect(formatMinutes(3480)).toBe('58 min');
  });

  it('shows at least 1 min when there is some time', () => {
    expect(formatMinutes(20)).toBe('1 min');
  });

  it('shows 0 min when there is no time', () => {
    expect(formatMinutes(0)).toBe('0 min');
  });
});

describe('formatEstimate', () => {
  it('keeps minutes under an hour, rounded, at least 1 with some time', () => {
    expect(formatEstimate(0)).toBe('0 min');
    expect(formatEstimate(30)).toBe('1 min');
    expect(formatEstimate(49 * 60)).toBe('49 min');
    expect(formatEstimate(59 * 60 + 29)).toBe('59 min');
  });

  it('writes an hour or more in hours and minutes, after rounding to the minute', () => {
    expect(formatEstimate(59 * 60 + 30)).toBe('1 h');
    expect(formatEstimate(60 * 60)).toBe('1 h');
    expect(formatEstimate(75 * 60)).toBe('1 h 15 min');
    expect(formatEstimate(76_920)).toBe('21 h 22 min');
  });

  it('leaves formatMinutes, the time of a workout, in minutes', () => {
    expect(formatMinutes(75 * 60)).toBe('75 min');
  });
});
