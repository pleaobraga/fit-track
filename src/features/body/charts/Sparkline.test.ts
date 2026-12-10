import { sparkPoints } from './Sparkline';

describe('sparkPoints', () => {
  it('spreads the days across the width, the highest at the top', () => {
    const points = sparkPoints([10, 20, 15], 78);
    expect(points.map(([x]) => x)).toEqual([2, 39, 76]);
    expect(points[1]?.[1]).toBe(2);
    expect(points[0]?.[1]).toBe(16);
  });

  it('draws equal days as a flat line at the bottom', () => {
    expect(sparkPoints([5, 5], 40).map(([, y]) => y)).toEqual([16, 16]);
  });
});
