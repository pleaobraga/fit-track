import { workoutShortTitle, workoutTitle } from './titles';

describe('workoutTitle', () => {
  it('names the variation when the routine has more than one', () => {
    expect(workoutTitle({ routineName: 'Ficha A', variationLabel: 'A1', variationCount: 2 })).toBe(
      'Ficha A, variação A1',
    );
  });

  it('uses only the routine name when there is a single variation', () => {
    expect(workoutTitle({ routineName: 'Ficha C', variationLabel: 'C', variationCount: 1 })).toBe(
      'Ficha C',
    );
  });
});

describe('workoutShortTitle', () => {
  it('shortens "Ficha X" names to "Ficha X1" with several variations', () => {
    expect(
      workoutShortTitle({ routineName: 'Ficha B', variationLabel: 'B1', variationCount: 2 }),
    ).toBe('Ficha B1');
  });

  it('uses the variation label itself for other names', () => {
    expect(
      workoutShortTitle({
        routineName: 'Peito e costas',
        variationLabel: 'Peito e costas 2',
        variationCount: 2,
      }),
    ).toBe('Peito e costas 2');
  });

  it('uses the routine name when there is a single variation', () => {
    expect(
      workoutShortTitle({ routineName: 'Ficha C', variationLabel: 'C', variationCount: 1 }),
    ).toBe('Ficha C');
  });
});
