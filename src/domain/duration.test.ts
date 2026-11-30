import { formatSeconds } from '@/domain/duration';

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
