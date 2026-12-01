import { parsePadValue, pressKey } from './numberPadInput';

describe('pressKey', () => {
  it('replaces the text with the first key when fresh', () => {
    expect(pressKey('65', '6', 'load', true)).toBe('6');
    expect(pressKey('65', ',', 'load', true)).toBe('0,');
  });

  it('ignores a key that is not valid when fresh, keeping the text', () => {
    expect(pressKey('10', ',', 'reps', true)).toBe('10');
  });

  it('appends digits and one comma to a load', () => {
    expect(pressKey('67', ',', 'load', false)).toBe('67,');
    expect(pressKey('67,', '5', 'load', false)).toBe('67,5');
    expect(pressKey('', ',', 'load', false)).toBe('0,');
  });

  it('allows one comma and one decimal digit only', () => {
    expect(pressKey('67,5', '5', 'load', false)).toBe('67,5');
    expect(pressKey('67,', ',', 'load', false)).toBe('67,');
  });

  it('allows three whole digits in a load', () => {
    expect(pressKey('999', '9', 'load', false)).toBe('999');
    expect(pressKey('999', ',', 'load', false)).toBe('999,');
  });

  it('allows three digits and no comma in repetitions', () => {
    expect(pressKey('10', ',', 'reps', false)).toBe('10');
    expect(pressKey('123', '4', 'reps', false)).toBe('123');
    expect(pressKey('12', '3', 'reps', false)).toBe('123');
  });

  it('does not keep a leading zero before another digit', () => {
    expect(pressKey('0', '5', 'load', false)).toBe('5');
    expect(pressKey('0', '5', 'reps', false)).toBe('5');
    expect(pressKey('0,', '5', 'load', false)).toBe('0,5');
  });

  it('removes the last character with backspace', () => {
    expect(pressKey('6', 'backspace', 'load', false)).toBe('');
    expect(pressKey('67,5', 'backspace', 'load', false)).toBe('67,');
    expect(pressKey('', 'backspace', 'load', false)).toBe('');
  });
});

describe('parsePadValue', () => {
  it('reads a load in grams', () => {
    expect(parsePadValue('67,5', 'load')).toBe(67500);
    expect(parsePadValue('0', 'load')).toBe(0);
  });

  it('gives null for an empty or unfinished load', () => {
    expect(parsePadValue('', 'load')).toBeNull();
    expect(parsePadValue('67,', 'load')).toBeNull();
  });

  it('reads repetitions from 1 to 999', () => {
    expect(parsePadValue('12', 'reps')).toBe(12);
    expect(parsePadValue('999', 'reps')).toBe(999);
    expect(parsePadValue('0', 'reps')).toBeNull();
    expect(parsePadValue('', 'reps')).toBeNull();
    expect(parsePadValue('1,5', 'reps')).toBeNull();
  });
});

describe('seconds mode', () => {
  it('takes up to four digits and no comma', () => {
    expect(pressKey('599', '9', 'seconds', false)).toBe('5999');
    expect(pressKey('5999', '1', 'seconds', false)).toBe('5999');
    expect(pressKey('45', ',', 'seconds', false)).toBe('45');
    expect(pressKey('', ',', 'seconds', false)).toBe('');
    expect(pressKey('0', '7', 'seconds', false)).toBe('7');
    expect(pressKey('45', '3', 'seconds', true)).toBe('3');
    expect(pressKey('45', ',', 'seconds', true)).toBe('45');
  });

  it('reads whole seconds from 1 to 5999', () => {
    expect(parsePadValue('45', 'seconds')).toBe(45);
    expect(parsePadValue('1', 'seconds')).toBe(1);
    expect(parsePadValue('5999', 'seconds')).toBe(5999);
    expect(parsePadValue('6000', 'seconds')).toBeNull();
    expect(parsePadValue('9999', 'seconds')).toBeNull();
    expect(parsePadValue('0', 'seconds')).toBeNull();
    expect(parsePadValue('', 'seconds')).toBeNull();
    expect(parsePadValue('4,5', 'seconds')).toBeNull();
  });
});
