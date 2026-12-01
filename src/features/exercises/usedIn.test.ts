import { describeUsage } from './usedIn';

describe('describeUsage', () => {
  it('lists both variations of a two-variation routine', () => {
    expect(
      describeUsage({ routineName: 'Ficha A', variationCount: 2, variationLabels: ['A1', 'A2'] }),
    ).toEqual({
      routineName: 'Ficha A',
      detail: ' (variações A1 e A2)',
    });
  });

  it('joins several variations with commas and "e"', () => {
    expect(
      describeUsage({
        routineName: 'Ficha A',
        variationCount: 3,
        variationLabels: ['A1', 'A2', 'A3'],
      }),
    ).toEqual({
      routineName: 'Ficha A',
      detail: ' (variações A1, A2 e A3)',
    });
  });

  it('uses the singular for one of several variations', () => {
    expect(
      describeUsage({ routineName: 'Ficha A', variationCount: 2, variationLabels: ['A1'] }),
    ).toEqual({
      routineName: 'Ficha A',
      detail: ' (variação A1)',
    });
    expect(
      describeUsage({ routineName: 'Pernas', variationCount: 2, variationLabels: ['Pernas 2'] }),
    ).toEqual({
      routineName: 'Pernas',
      detail: ' (variação Pernas 2)',
    });
  });

  it('names only the routine when it has a single variation', () => {
    expect(
      describeUsage({ routineName: 'Ficha C', variationCount: 1, variationLabels: ['C'] }),
    ).toEqual({
      routineName: 'Ficha C',
      detail: '',
    });
    expect(
      describeUsage({ routineName: 'Pernas', variationCount: 1, variationLabels: ['Pernas'] }),
    ).toEqual({
      routineName: 'Pernas',
      detail: '',
    });
  });

  it('shows no detail for a routine with one variation, even with a name', () => {
    expect(
      describeUsage({ routineName: 'Ficha C', variationCount: 1, variationLabels: ['Peito'] }),
    ).toEqual({
      routineName: 'Ficha C',
      detail: '',
    });
  });

  it('shows the names of the variations that use the exercise', () => {
    expect(
      describeUsage({
        routineName: 'Ficha A',
        variationCount: 2,
        variationLabels: ['Foco peito', 'A2'],
      }),
    ).toEqual({
      routineName: 'Ficha A',
      detail: ' (variações Foco peito e A2)',
    });
  });
});
