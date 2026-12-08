import {
  EXERCISE_NAME_MAX,
  GROUP_NAME_MAX,
  ROUTINE_NAME_MAX,
  fieldMaxLength,
  scrollYToShow,
} from './names';

describe('name limits (mockup 222 · option A)', () => {
  it('has the chosen limits', () =>
    expect([EXERCISE_NAME_MAX, ROUTINE_NAME_MAX, GROUP_NAME_MAX]).toEqual([60, 40, 24]));
});

describe('fieldMaxLength', () => {
  it('gives the limit to a name within it', () => expect(fieldMaxLength(40, 'Ficha A')).toBe(40));
  it('gives the limit to a name exactly at it', () =>
    expect(fieldMaxLength(40, 'x'.repeat(40))).toBe(40));
  it('never cuts a stored name that is longer', () =>
    expect(fieldMaxLength(40, 'x'.repeat(80))).toBe(80));
  it('follows a long name down as it is shortened', () =>
    expect(fieldMaxLength(40, 'x'.repeat(55))).toBe(55));
});

describe('scrollYToShow', () => {
  const view = { viewportHeight: 400, margin: 8 };

  it('keeps the scroll when the field is already in view', () =>
    expect(scrollYToShow({ ...view, top: 100, bottom: 200, scrollY: 0 })).toBe(0));

  it('scrolls down until the bottom of the field is above the edge, with the margin', () =>
    expect(scrollYToShow({ ...view, top: 500, bottom: 600, scrollY: 0 })).toBe(208));

  it('scrolls up to a field above the visible area', () =>
    expect(scrollYToShow({ ...view, top: 50, bottom: 100, scrollY: 300 })).toBe(42));

  it('never scrolls above the top', () =>
    expect(scrollYToShow({ ...view, top: 2, bottom: 40, scrollY: 100 })).toBe(0));
});
