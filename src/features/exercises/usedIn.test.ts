import { describeUsage } from './usedIn';

describe('describeUsage', () => {
  it('lists both variations of a two-variation routine', () => {
    expect(describeUsage({ routineName: 'Ficha A', variationLabels: ['A1', 'A2'] })).toEqual({
      routineName: 'Ficha A',
      detail: ' (variações A1 e A2)',
    });
  });

  it('joins several variations with commas and "e"', () => {
    expect(describeUsage({ routineName: 'Ficha A', variationLabels: ['A1', 'A2', 'A3'] })).toEqual({
      routineName: 'Ficha A',
      detail: ' (variações A1, A2 e A3)',
    });
  });

  it('uses the singular for one of several variations', () => {
    expect(describeUsage({ routineName: 'Ficha A', variationLabels: ['A1'] })).toEqual({
      routineName: 'Ficha A',
      detail: ' (variação A1)',
    });
    expect(describeUsage({ routineName: 'Pernas', variationLabels: ['Pernas 2'] })).toEqual({
      routineName: 'Pernas',
      detail: ' (variação Pernas 2)',
    });
  });

  it('names only the routine when it has a single variation', () => {
    expect(describeUsage({ routineName: 'Ficha C', variationLabels: ['C'] })).toEqual({
      routineName: 'Ficha C',
      detail: '',
    });
    expect(describeUsage({ routineName: 'Pernas', variationLabels: ['Pernas'] })).toEqual({
      routineName: 'Pernas',
      detail: '',
    });
  });
});
