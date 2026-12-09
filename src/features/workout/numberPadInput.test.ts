import {
  clockFromDigits,
  digitsFromSeconds,
  parsePadValue,
  pressKey,
  secondsFromDigits,
} from './numberPadInput';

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

describe('a load step, with two decimals (user, 07/12/2026)', () => {
  it('takes a second decimal only when asked', () => {
    expect(pressKey('1,2', '5', 'load', false)).toBe('1,2');
    expect(pressKey('1,2', '5', 'load', false, 2)).toBe('1,25');
    expect(pressKey('1,25', '9', 'load', false, 2)).toBe('1,25');
  });

  it('reads it in grams', () => {
    expect(parsePadValue('1,25', 'load')).toBeNull();
    expect(parsePadValue('1,25', 'load', 2)).toBe(1250);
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

  it('reads 0 repetitions when the field takes 0 (a part after the first, mockup 243)', () => {
    expect(parsePadValue('0', 'reps', 1, 0)).toBe(0);
    expect(parsePadValue('7', 'reps', 1, 0)).toBe(7);
    expect(parsePadValue('', 'reps', 1, 0)).toBeNull();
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

  it('reads the digits as minutes and two-digit seconds, from the right', () => {
    expect(parsePadValue('1', 'seconds')).toBe(1);
    expect(parsePadValue('45', 'seconds')).toBe(45);
    expect(parsePadValue('102', 'seconds')).toBe(62);
    expect(parsePadValue('1234', 'seconds')).toBe(754);
    expect(parsePadValue('0', 'seconds')).toBeNull();
    expect(parsePadValue('', 'seconds')).toBeNull();
    expect(parsePadValue('4,5', 'seconds')).toBeNull();
  });
});

describe('secondsFromDigits', () => {
  it('is minutes times 60 plus the last two digits', () => {
    expect(secondsFromDigits('1')).toBe(1);
    expect(secondsFromDigits('10')).toBe(10);
    expect(secondsFromDigits('59')).toBe(59);
    expect(secondsFromDigits('100')).toBe(60);
    expect(secondsFromDigits('102')).toBe(62);
    expect(secondsFromDigits('1234')).toBe(754);
    expect(secondsFromDigits('5959')).toBe(3599);
  });

  it('accepts seconds above 59 and counts them in', () => {
    expect(secondsFromDigits('90')).toBe(90);
    expect(secondsFromDigits('190')).toBe(150);
  });

  it('caps at 99:59', () => {
    expect(secondsFromDigits('9959')).toBe(5999);
    expect(secondsFromDigits('9960')).toBe(5999);
    expect(secondsFromDigits('9999')).toBe(5999);
  });

  it('is null at zero, empty, or when it is not up to four digits', () => {
    expect(secondsFromDigits('0')).toBeNull();
    expect(secondsFromDigits('000')).toBeNull();
    expect(secondsFromDigits('')).toBeNull();
    expect(secondsFromDigits('12345')).toBeNull();
    expect(secondsFromDigits('1,5')).toBeNull();
  });
});

describe('clockFromDigits', () => {
  it('shows the digits typed so far as a clock', () => {
    expect(clockFromDigits('1')).toBe('0:01');
    expect(clockFromDigits('10')).toBe('0:10');
    expect(clockFromDigits('102')).toBe('1:02');
    expect(clockFromDigits('1234')).toBe('12:34');
    expect(clockFromDigits('0')).toBe('0:00');
  });

  it('shows seconds above 59 folded into minutes, as OK stores them', () => {
    expect(clockFromDigits('190')).toBe('2:30');
    expect(clockFromDigits('175')).toBe('2:15');
    expect(clockFromDigits('45')).toBe('0:45');
  });

  it('shows a time past 99:59 as 99:59, as OK stores it', () => {
    expect(clockFromDigits('9999')).toBe('99:59');
    expect(clockFromDigits('9960')).toBe('99:59');
    expect(clockFromDigits('9959')).toBe('99:59');
  });

  it('shows nothing for nothing typed', () => {
    expect(clockFromDigits('')).toBe('');
  });
});

describe('digitsFromSeconds', () => {
  it('writes a time as the digits that type it', () => {
    expect(digitsFromSeconds(5)).toBe('5');
    expect(digitsFromSeconds(45)).toBe('45');
    expect(digitsFromSeconds(62)).toBe('102');
    expect(digitsFromSeconds(150)).toBe('230');
    expect(digitsFromSeconds(5999)).toBe('9959');
  });

  it('round-trips through secondsFromDigits and clockFromDigits', () => {
    for (const seconds of [1, 59, 60, 62, 754, 3599, 5999]) {
      expect(secondsFromDigits(digitsFromSeconds(seconds))).toBe(seconds);
    }
    expect(clockFromDigits(digitsFromSeconds(62))).toBe('1:02');
  });
});

describe("the isometric hold, 'hold' (mockup 253 · opção 1)", () => {
  it('reads whole seconds as written, from 1 to the longest time', () => {
    expect(parsePadValue('120', 'hold')).toBe(120);
    expect(parsePadValue('5999', 'hold')).toBe(5999);
    expect(parsePadValue('6000', 'hold')).toBeNull();
    expect(parsePadValue('0', 'hold')).toBeNull();
    expect(parsePadValue('', 'hold')).toBeNull();
  });

  it('takes up to four digits and no comma', () => {
    expect(pressKey('120', '5', 'hold', false)).toBe('1205');
    expect(pressKey('1205', '5', 'hold', false)).toBe('1205');
    expect(pressKey('12', ',', 'hold', false)).toBe('12');
  });
});
