import {
  barLayout,
  hiddenCounts,
  MIN_GUTTER,
  offsetToCenter,
  restingOffsets,
} from './plateBarLayout';

describe('barLayout', () => {
  it('is plain, with no gutter and no scrolling, when every set fits', () => {
    expect(barLayout({ viewportWidth: 300, itemWidth: 60, count: 5 })).toEqual({
      gutter: 0,
      whole: 5,
      maxStep: 0,
    });
  });

  it('shows whole sets between two equal gutters of at least the minimum, when the row overflows', () => {
    // 370 wide, 78 per set: four whole sets leave 58 for the two gutters.
    expect(barLayout({ viewportWidth: 370, itemWidth: 78, count: 7 })).toEqual({
      gutter: 29,
      whole: 4,
      maxStep: 3,
    });
  });

  it('keeps the gutters and the whole sets exactly filling the bar, whatever its width', () => {
    for (const viewportWidth of [250, 301, 334, 370, 412, 500]) {
      for (const itemWidth of [64, 78]) {
        const layout = barLayout({ viewportWidth, itemWidth, count: 12 });
        expect(layout.gutter).toBeGreaterThanOrEqual(MIN_GUTTER);
        expect(layout.whole * itemWidth + 2 * layout.gutter).toBe(viewportWidth);
        expect(layout.maxStep).toBe(12 - layout.whole);
      }
    }
  });

  it('never claims less than one whole set', () => {
    expect(barLayout({ viewportWidth: 100, itemWidth: 78, count: 3 }).whole).toBe(1);
  });
});

describe('restingOffsets', () => {
  it('lists only multiples of the width of a set, from the first to the last step', () => {
    expect(restingOffsets({ viewportWidth: 370, itemWidth: 78, count: 7 })).toEqual([
      0, 78, 156, 234,
    ]);
  });

  it('has the single offset zero when every set fits', () => {
    expect(restingOffsets({ viewportWidth: 300, itemWidth: 60, count: 4 })).toEqual([0]);
  });
});

describe('hiddenCounts', () => {
  const bar = { viewportWidth: 370, itemWidth: 78, count: 7 };

  it('counts the sets beyond the gutter on the right at the start of the bar', () => {
    expect(hiddenCounts({ ...bar, offsetX: 0 })).toEqual({ left: 0, right: 3 });
  });

  it('counts the sets hidden on both sides at a resting place in the middle', () => {
    expect(hiddenCounts({ ...bar, offsetX: 78 })).toEqual({ left: 1, right: 2 });
    expect(hiddenCounts({ ...bar, offsetX: 156 })).toEqual({ left: 2, right: 1 });
  });

  it('hides nothing on the right at the last resting place, where the last set is whole', () => {
    expect(hiddenCounts({ ...bar, offsetX: 234 })).toEqual({ left: 3, right: 0 });
  });

  it('hides nothing when every set fits', () => {
    expect(hiddenCounts({ offsetX: 0, viewportWidth: 300, itemWidth: 60, count: 4 })).toEqual({
      left: 0,
      right: 0,
    });
  });
});

describe('offsetToCenter', () => {
  const bar = { viewportWidth: 370, itemWidth: 78, count: 7 };

  it('puts the set second from the left when four fit, clamped to the ends of the bar', () => {
    expect(offsetToCenter({ ...bar, index: 0 })).toBe(0);
    expect(offsetToCenter({ ...bar, index: 1 })).toBe(0);
    expect(offsetToCenter({ ...bar, index: 3 })).toBe(156);
    expect(offsetToCenter({ ...bar, index: 5 })).toBe(234);
    expect(offsetToCenter({ ...bar, index: 6 })).toBe(234);
  });

  it('centres the set when an odd number of sets fit', () => {
    // 334 wide: three whole sets and two gutters of 50.
    expect(offsetToCenter({ viewportWidth: 334, itemWidth: 78, count: 9, index: 4 })).toBe(3 * 78);
  });

  it('stays at zero when every set fits', () => {
    expect(offsetToCenter({ viewportWidth: 300, itemWidth: 60, count: 4, index: 2 })).toBe(0);
  });

  it('always rests on the boundary of a set, and keeps the set whole in view', () => {
    for (const viewportWidth of [250, 301, 334, 370, 412]) {
      for (const itemWidth of [64, 78]) {
        for (const count of [3, 5, 7, 12]) {
          const measures = { viewportWidth, itemWidth, count };
          const { gutter } = barLayout(measures);
          for (let index = 0; index < count; index += 1) {
            const offset = offsetToCenter({ ...measures, index });
            expect(offset % itemWidth).toBe(0);
            if (count * itemWidth > viewportWidth) {
              // Whole between the two gutters, not under the faded strips.
              expect(gutter + index * itemWidth).toBeGreaterThanOrEqual(offset + gutter);
              expect(gutter + (index + 1) * itemWidth).toBeLessThanOrEqual(
                offset + viewportWidth - gutter,
              );
            }
          }
        }
      }
    }
  });
});
