import { STRIP_GUTTER, stripHidden, stripOffsetFor, stripStep } from './stripLayout';

// Four chips of 84 dp, 6 dp apart, then the "+" of 40: a row of 400 dp in a strip of 292.
const items = [...[0, 90, 180, 270].map((x) => ({ x, width: 84 })), { x: 360, width: 40 }];
const base = { viewportWidth: 292, items, contentWidth: 400 };

describe('stripHidden', () => {
  it('hides nothing when everything fits or the strip is not measured', () => {
    expect(stripHidden({ ...base, offsetX: 0, contentWidth: 280 })).toEqual({ left: 0, right: 0 });
    expect(stripHidden({ ...base, offsetX: 0, viewportWidth: 0 })).toEqual({ left: 0, right: 0 });
  });

  it('counts the chips cut by the edges, clear of the marks', () => {
    // At the start the right mark covers the last 28 dp: the 4th chip (270–354) and the "+".
    expect(stripHidden({ ...base, offsetX: 0 })).toEqual({ left: 0, right: 2 });
    // At the end the left mark covers 108–136: the 1st and 2nd chips are cut.
    expect(stripHidden({ ...base, offsetX: 108 })).toEqual({ left: 2, right: 0 });
  });
});

describe('stripOffsetFor', () => {
  it('centres the chip, within the row', () => {
    expect(stripOffsetFor({ ...base, offsetX: 0 }, 0)).toBe(0);
    expect(stripOffsetFor({ ...base, offsetX: 0 }, 2)).toBe(222 - 146);
    expect(stripOffsetFor({ ...base, offsetX: 0 }, 3)).toBe(108);
  });
});

describe('stripStep', () => {
  it('brings the nearest hidden chip into view on that side', () => {
    expect(stripStep({ ...base, offsetX: 0 }, 'right')).toBe(90);
    expect(stripStep({ ...base, offsetX: 90 }, 'right')).toBe(108);
    expect(stripStep({ ...base, offsetX: 108 }, 'left')).toBe(90 - STRIP_GUTTER);
    expect(stripStep({ ...base, offsetX: 62 }, 'left')).toBe(0);
  });
});
