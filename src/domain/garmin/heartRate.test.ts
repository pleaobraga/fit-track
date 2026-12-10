import { averageOf, decodeSamples, encodeSamples, maxOf, minOf, sliceSamples } from './heartRate';

const T = 1_000_000;

describe('the heart-rate text', () => {
  it('writes two hexadecimal digits a step, 00 for a gap, and reads them back', () => {
    const text = encodeSamples(
      [
        [T, 98],
        [T + 1000, 99],
        [T + 4000, 300],
      ],
      T,
      1,
    );
    expect(text).toBe('62630000fe');
    expect(decodeSamples(text, T, 1)).toEqual({
      startedAt: T,
      stepSeconds: 1,
      values: [98, 99, null, null, 254],
    });
  });

  it('places readings on steps of two minutes', () => {
    expect(encodeSamples([[T + 240_000, 60]], T, 120)).toBe('00003c');
  });

  it('slices between two times, at both edges', () => {
    const samples = decodeSamples('0a0b0c0d0e', T, 1);
    expect(sliceSamples(samples, T + 1000, T + 3000).values).toEqual([11, 12]);
    expect(sliceSamples(samples, T - 5000, T + 1000).values).toEqual([10]);
    expect(sliceSamples(samples, T + 4000, T + 99_000)).toEqual({
      startedAt: T + 4000,
      stepSeconds: 1,
      values: [14],
    });
    expect(sliceSamples(samples, T + 9000, T + 10_000).values).toEqual([]);
  });

  it('averages, and finds the highest and the lowest, ignoring gaps', () => {
    const samples = decodeSamples('64006e0078', T, 1);
    expect(averageOf(samples)).toBe(110);
    expect(maxOf(samples)).toBe(120);
    expect(minOf(samples)).toBe(100);
    const empty = decodeSamples('0000', T, 1);
    expect([averageOf(empty), maxOf(empty), minOf(empty)]).toEqual([null, null, null]);
  });
});
