import {
  barLayout,
  hiddenCounts,
  MIN_GUTTER,
  offsetToCenter,
  restingOffsets,
} from './plateBarLayout';

// 546 wide in all, in a bar 370 wide.
const bar = { viewportWidth: 370, itemWidth: 78, count: 7 };

describe('barLayout', () => {
  it('is plain, with no gutter and no scrolling, when every set fits', () => {
    expect(barLayout({ viewportWidth: 300, itemWidth: 60, count: 5 })).toEqual({
      gutter: 0,
      maxOffset: 0,
    });
  });

  it('keeps a strip for the edge marks and scrolls until the last set meets the right edge', () => {
    expect(barLayout(bar)).toEqual({ gutter: 28, maxOffset: 176 });
  });

  it('is plain while the bar is not measured yet', () => {
    expect(barLayout({ viewportWidth: 0, itemWidth: 78, count: 7 })).toEqual({
      gutter: 0,
      maxOffset: 0,
    });
  });
});

describe('restingOffsets', () => {
  it('starts at zero, rests with each set just after the left strip, and ends at the last set flush right', () => {
    expect(restingOffsets(bar)).toEqual([0, 50, 128, 176]);
  });

  it('has the single offset zero when every set fits', () => {
    expect(restingOffsets({ viewportWidth: 300, itemWidth: 60, count: 4 })).toEqual([0]);
  });

  it('keeps every resting offset increasing and within 0 and maxOffset, for any width', () => {
    for (let viewportWidth = 250; viewportWidth <= 500; viewportWidth += 1) {
      for (const itemWidth of [64, 78]) {
        const measures = { viewportWidth, itemWidth, count: 12 };
        const { gutter, maxOffset } = barLayout(measures);
        const offsets = restingOffsets(measures);
        expect(gutter).toBe(MIN_GUTTER);
        expect(offsets[0]).toBe(0);
        expect(offsets[offsets.length - 1]).toBe(maxOffset);
        offsets.forEach((offset, index) => {
          expect(offset).toBeGreaterThanOrEqual(0);
          expect(offset).toBeLessThanOrEqual(maxOffset);
          if (index > 0) expect(offset).toBeGreaterThan(offsets[index - 1] ?? Infinity);
        });
      }
    }
  });
});

describe('hiddenCounts', () => {
  it('counts only the sets beyond the right strip at the start of the bar, none at the left', () => {
    expect(hiddenCounts({ ...bar, offsetX: 0 })).toEqual({ left: 0, right: 3 });
  });

  it('counts the sets hidden on both sides at a resting place in the middle', () => {
    expect(hiddenCounts({ ...bar, offsetX: 50 })).toEqual({ left: 1, right: 2 });
    expect(hiddenCounts({ ...bar, offsetX: 128 })).toEqual({ left: 2, right: 1 });
  });

  it('hides nothing on the right at the last resting place, where the last set is whole', () => {
    expect(hiddenCounts({ ...bar, offsetX: 176 })).toEqual({ left: 3, right: 0 });
  });

  it('hides nothing when every set fits', () => {
    expect(hiddenCounts({ offsetX: 0, viewportWidth: 300, itemWidth: 60, count: 4 })).toEqual({
      left: 0,
      right: 0,
    });
  });
});

describe('offsetToCenter', () => {
  it('rests the first sets at the left edge', () => {
    expect(offsetToCenter({ ...bar, index: 0 })).toBe(0);
  });

  it('picks the resting place that leaves the set nearest the middle of the bar', () => {
    expect(offsetToCenter({ ...bar, index: 3 })).toBe(50);
    // Whole at 50, 128 and 176; its centre, 351, is closest to the middle at 176 (361).
    expect(offsetToCenter({ ...bar, index: 4 })).toBe(176);
    expect(offsetToCenter({ ...bar, index: 6 })).toBe(176);
  });

  it('stays at zero when every set fits', () => {
    expect(offsetToCenter({ viewportWidth: 300, itemWidth: 60, count: 4, index: 2 })).toBe(0);
  });

  it('always rests on a resting place and keeps the set whole between the useful edges', () => {
    for (const viewportWidth of [250, 301, 334, 370, 412]) {
      for (const itemWidth of [64, 78]) {
        for (const count of [3, 5, 7, 12]) {
          const measures = { viewportWidth, itemWidth, count };
          const { gutter, maxOffset } = barLayout(measures);
          for (let index = 0; index < count; index += 1) {
            const offset = offsetToCenter({ ...measures, index });
            expect(restingOffsets(measures)).toContain(offset);
            if (maxOffset > 0) {
              const left = offset === 0 ? 0 : offset + gutter;
              const right =
                offset === maxOffset ? offset + viewportWidth : offset + viewportWidth - gutter;
              expect(index * itemWidth).toBeGreaterThanOrEqual(left);
              expect((index + 1) * itemWidth).toBeLessThanOrEqual(right);
            }
          }
        }
      }
    }
  });
});
