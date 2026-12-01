import { hiddenCounts, offsetToCenter } from './plateBarLayout';

describe('hiddenCounts', () => {
  it('counts the sets hidden on the right at the start of the bar', () => {
    expect(hiddenCounts({ offsetX: 0, viewportWidth: 300, itemWidth: 60, count: 9 })).toEqual({
      left: 0,
      right: 4,
    });
  });

  it('counts the sets hidden on both sides after scrolling', () => {
    expect(hiddenCounts({ offsetX: 180, viewportWidth: 300, itemWidth: 60, count: 9 })).toEqual({
      left: 3,
      right: 1,
    });
  });

  it('hides nothing when every set fits', () => {
    expect(hiddenCounts({ offsetX: 0, viewportWidth: 300, itemWidth: 60, count: 4 })).toEqual({
      left: 0,
      right: 0,
    });
  });
});

describe('offsetToCenter', () => {
  it('centres the set, clamped to the ends of the bar', () => {
    expect(offsetToCenter({ index: 0, viewportWidth: 300, itemWidth: 60, count: 9 })).toBe(0);
    expect(offsetToCenter({ index: 4, viewportWidth: 300, itemWidth: 60, count: 9 })).toBe(120);
    expect(offsetToCenter({ index: 8, viewportWidth: 300, itemWidth: 60, count: 9 })).toBe(240);
  });

  it('stays at zero when every set fits', () => {
    expect(offsetToCenter({ index: 2, viewportWidth: 300, itemWidth: 60, count: 4 })).toBe(0);
  });
});
