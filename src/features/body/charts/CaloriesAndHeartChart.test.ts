import { chartGeometry } from './CaloriesAndHeartChart';

describe('chartGeometry', () => {
  it('gives each workout a column, the tallest bar to the most calories', () => {
    const geometry = chartGeometry(
      [
        { workoutId: 'a', label: '01/12', calories: 200, averageHr: 100 },
        { workoutId: 'b', label: '02/12', calories: 400, averageHr: 120 },
      ],
      100,
    );
    expect(geometry.map((item) => item.center)).toEqual([25, 75]);
    expect(geometry[1]?.barHeight).toBe(64);
    expect(geometry[0]?.barHeight).toBe(32);
    expect(geometry[1]!.heartY!).toBeLessThan(geometry[0]!.heartY!);
  });

  it('leaves a point out of the line when the watch gave no heart rate', () => {
    const geometry = chartGeometry(
      [{ workoutId: 'a', label: '01/12', calories: null, averageHr: null }],
      50,
    );
    expect(geometry[0]).toMatchObject({ barHeight: 0, heartY: null });
  });
});
