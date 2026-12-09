import { needsTight, TIGHT_SAVING } from './tightCard';

describe('needsTight (mockup 248 · opção 1)', () => {
  it('is loose while the content fits', () => {
    expect(needsTight(500, 520, false)).toBe(false);
    expect(needsTight(520, 520, false)).toBe(false);
  });

  it('tightens when the content is taller than the viewport', () => {
    expect(needsTight(540, 520, false)).toBe(true);
  });

  it('once tight, compares the height the content would have loose, so it does not flip', () => {
    // Tight, the content is 530 - 22 = 508: it fits, but loose it would not.
    expect(needsTight(530 - TIGHT_SAVING, 520, true)).toBe(true);
    // Loose it would fit too: back to loose.
    expect(needsTight(500 - TIGHT_SAVING, 520, true)).toBe(false);
  });

  it('keeps what it was until both heights are known', () => {
    expect(needsTight(0, 520, true)).toBe(true);
    expect(needsTight(540, 0, false)).toBe(false);
  });
});
