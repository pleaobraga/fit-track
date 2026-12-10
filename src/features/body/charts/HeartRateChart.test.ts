import { GRID_GUTTER, gridLines, heartRange, plotWidth } from './HeartRateChart';

const samples = (values: number[]) => ({ startedAt: 0, stepSeconds: 120, values });

describe('the heart-rate chart range', () => {
  it('spans at least 85 to 170 for a workout', () => {
    expect(heartRange(samples([100, 150]))).toEqual([85, 170]);
    expect(heartRange(samples([100, 190]))).toEqual([85, 195]);
    expect(gridLines([85, 170])).toEqual([100, 130, 160]);
  });

  it('fits the readings of a night, with a line every 10 beats', () => {
    expect(heartRange(samples([46, 52, 70]), true)).toEqual([41, 75]);
    expect(gridLines([41, 75], true)).toEqual([50, 60, 70]);
  });
});

describe('the room of the plot', () => {
  it('leaves a column for the grid numbers, only when there is a grid', () => {
    expect(GRID_GUTTER).toBe(28);
    expect(plotWidth(290, true)).toBe(262);
    expect(plotWidth(290, false)).toBe(290);
    expect(plotWidth(20, true)).toBe(0);
  });
});
