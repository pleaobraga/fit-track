import { describe, expect, it } from 'vitest';

import { suggestName } from './names';

describe('suggestName', () => {
  it("keeps the phone's name when no user here has it", () => {
    expect(suggestName('Galaxy S23', ['Redmi Note 15 Pro'])).toBe('Galaxy S23');
  });

  it('adds the next free number when the name is taken', () => {
    expect(suggestName('Galaxy S23', ['Galaxy S23'])).toBe('Galaxy S23 (2)');
    expect(suggestName('Galaxy S23', ['Galaxy S23', 'Galaxy S23 (2)'])).toBe('Galaxy S23 (3)');
  });

  it('gives a name to a phone without one', () => {
    expect(suggestName('  ', [])).toBe('Celular');
  });
});
