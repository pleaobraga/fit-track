import { MIN_TOUCH, slopTo48 } from './touch';

describe('slopTo48', () => {
  it('adds half of what is missing to 48 dp on each side', () => {
    expect(MIN_TOUCH).toBe(48);
    expect(slopTo48(44)).toBe(2);
    expect(slopTo48(32)).toBe(8);
    expect(slopTo48(40)).toBe(4);
  });

  it('adds nothing to a piece of 48 dp or more', () => {
    expect(slopTo48(48)).toBe(0);
    expect(slopTo48(56)).toBe(0);
  });
});
