import { headLeft, hiddenHeads } from './loadsTableLayout';

describe('headLeft (mockup 246 · Tela 2)', () => {
  it('centres the head in the columns of a set wholly in view', () => {
    expect(headLeft({ start: 48, width: 96, headWidth: 40, offset: 0, viewport: 250 })).toBe(28);
  });

  it('centres the head in the stretch in view of a wide set cut by the left edge', () => {
    // Set 0..480, view 200..450: centre 325 → 325 - 20 = 305.
    expect(headLeft({ start: 0, width: 480, headWidth: 40, offset: 200, viewport: 250 })).toBe(305);
  });

  it('centres the head in the stretch in view of a set cut by the right edge', () => {
    // Set 100..580, view 0..250: stretch 100..250, centre 175 → 175 - 100 - 20 = 55.
    expect(headLeft({ start: 100, width: 480, headWidth: 40, offset: 0, viewport: 250 })).toBe(55);
  });

  it('never takes the head out of its own columns', () => {
    // Only 10 dp in view at the right end of the set: the head stops at its end.
    expect(headLeft({ start: 0, width: 200, headWidth: 40, offset: 190, viewport: 250 })).toBe(160);
    expect(headLeft({ start: 300, width: 200, headWidth: 40, offset: 0, viewport: 310 })).toBe(0);
    // A head wider than its columns stays at their start.
    expect(headLeft({ start: 0, width: 30, headWidth: 40, offset: 0, viewport: 250 })).toBe(0);
  });

  it('leaves out the faded edge under a mark, so the mark never covers the name', () => {
    // Set 0..480, view 200..450, a mark of 26 on the left: stretch 226..450, centre 338 → 318.
    expect(
      headLeft({ start: 0, width: 480, headWidth: 40, offset: 200, viewport: 250, insetLeft: 26 }),
    ).toBe(318);
    // A mark on the right: stretch 200..424, centre 312 → 292.
    expect(
      headLeft({ start: 0, width: 480, headWidth: 40, offset: 200, viewport: 250, insetRight: 26 }),
    ).toBe(292);
  });

  it('keeps the whole stretch in view when the set lies only under the faded edge', () => {
    // Set 0..220, view 200..450: only 200..220 in view, all of it under the mark.
    expect(
      headLeft({ start: 0, width: 220, headWidth: 40, offset: 200, viewport: 250, insetLeft: 26 }),
    ).toBe(180);
  });

  it('centres in its columns before the viewport is measured', () => {
    expect(headLeft({ start: 0, width: 96, headWidth: 40, offset: 0, viewport: 0 })).toBe(28);
  });
});

describe('hiddenHeads (mockup 246 · Tela 2)', () => {
  const plain = (count: number, width = 48) =>
    Array.from({ length: count }, (_, i) => ({ start: i * width, width }));

  it('counts nothing when every set is in view', () => {
    expect(hiddenHeads(0, 300, plain(5), 26)).toEqual({ left: 0, right: 0 });
    expect(hiddenHeads(0, 0, plain(9), 26)).toEqual({ left: 0, right: 0 });
  });

  it('counts a set with less than the dumbbell in view as beyond its edge', () => {
    // View 0..250: f (240..288) shows 10 dp, g is out.
    expect(hiddenHeads(0, 250, plain(7), 26)).toEqual({ left: 0, right: 2 });
    expect(hiddenHeads(144, 250, plain(7), 26)).toEqual({ left: 3, right: 0 });
  });

  it('keeps a wide set in view while its head is, so the edges count fewer sets', () => {
    // Trab. 1 (0..96), a drop set of 8 parts and extras (96..720), Trab. 3 (720..768).
    const sets = [
      { start: 0, width: 96 },
      { start: 96, width: 624 },
      { start: 720, width: 48 },
    ];
    expect(hiddenHeads(300, 250, sets, 26)).toEqual({ left: 1, right: 1 });
  });

  it('adds up to the number of sets wherever the table is scrolled', () => {
    const sets = [
      { start: 0, width: 48 },
      { start: 48, width: 624 },
      { start: 672, width: 48 },
      { start: 720, width: 48 },
    ];
    for (let offset = 0; offset <= 518; offset += 7) {
      const { left, right } = hiddenHeads(offset, 250, sets, 26);
      const inView = sets.filter(
        (set) => Math.min(set.start + set.width, offset + 250) - Math.max(set.start, offset) >= 26,
      ).length;
      expect(left + right + inView).toBe(sets.length);
    }
  });
});
