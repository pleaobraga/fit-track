import { limitsOf, shownOf, spokenOf, typedOf, WORDS } from './valueFields';

describe("the isometric hold, 'hold' (mockup 253 · opção 1)", () => {
  it('counts in seconds with "s"', () => {
    expect(limitsOf('hold', 2500)).toEqual({ min: 1, max: 5999, step: 5 });
    expect(WORDS.hold).toEqual({ noun: 'tempo', title: 'Tempo', unit: 's' });
    expect(shownOf('hold', 120)).toBe('120');
    expect(typedOf('hold', '120')).toBe('120');
    expect(spokenOf('hold', 120)).toBe('120 segundos');
    expect(spokenOf('hold', 1)).toBe('1 segundo');
  });
});
