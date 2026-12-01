import { estimateSeconds, formatClock, formatMinutes } from './estimate';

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

describe('formatClock', () => {
  it('shows minutes and two-digit seconds', () => {
    expect(formatClock(90)).toBe('1:30');
    expect(formatClock(125)).toBe('2:05');
  });

  it('keeps a zero seconds part', () => {
    expect(formatClock(120)).toBe('2:00');
  });
});
