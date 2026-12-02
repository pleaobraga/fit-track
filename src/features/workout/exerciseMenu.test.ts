import { exerciseMenuOptions } from './exerciseMenu';

describe('exerciseMenuOptions', () => {
  it('lists the comparison, the swap and the skip, in that order', () => {
    const options = exerciseMenuOptions({ ended: false, canCompare: true, comparing: false });
    expect(options.map((option) => option.label)).toEqual([
      'Comparar com a última vez',
      'Trocar exercício',
      'Pular exercício',
    ]);
    expect(options.map((option) => option.icon)).toEqual(['history', 'swap', 'skip']);
  });

  it('carries the state of the comparison on its switch only', () => {
    const [off] = exerciseMenuOptions({ ended: false, canCompare: true, comparing: false });
    expect(off?.switchValue).toBe(false);
    const [on, swap] = exerciseMenuOptions({ ended: false, canCompare: true, comparing: true });
    expect(on?.switchValue).toBe(true);
    expect(swap?.switchValue).toBeUndefined();
  });

  it('leaves the comparison out when there is no last time', () => {
    expect(
      exerciseMenuOptions({ ended: false, canCompare: false, comparing: false }).map(
        (option) => option.value,
      ),
    ).toEqual(['swap', 'skip']);
  });

  it('keeps only the comparison in an ended workout', () => {
    expect(
      exerciseMenuOptions({ ended: true, canCompare: true, comparing: false }).map(
        (option) => option.value,
      ),
    ).toEqual(['compare']);
  });

  it('is empty in an ended workout with nothing to compare', () => {
    expect(exerciseMenuOptions({ ended: true, canCompare: false, comparing: false })).toEqual([]);
  });
});
