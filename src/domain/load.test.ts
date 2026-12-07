import { formatLoad, formatLoadStep, parseLoad, parseLoadStep, roundLoad } from '@/domain/load';

describe('parseLoad', () => {
  it('parses a decimal comma', () => {
    expect(parseLoad('62,5')).toBe(62500);
  });

  it('parses a decimal point', () => {
    expect(parseLoad('62.5')).toBe(62500);
  });

  it('ignores surrounding spaces', () => {
    expect(parseLoad(' 60 ')).toBe(60000);
  });

  it('accepts zero', () => {
    expect(parseLoad('0')).toBe(0);
  });

  it('accepts the maximum of 999,9 kg', () => {
    expect(parseLoad('999,9')).toBe(999900);
  });

  it('rejects an empty string', () => {
    expect(parseLoad('')).toBeNull();
  });

  it('rejects letters', () => {
    expect(parseLoad('abc')).toBeNull();
    expect(parseLoad('6a')).toBeNull();
  });

  it('rejects signs', () => {
    expect(parseLoad('-5')).toBeNull();
    expect(parseLoad('+5')).toBeNull();
  });

  it('rejects values above 999,9 kg', () => {
    expect(parseLoad('1000')).toBeNull();
  });

  it('rejects more than one decimal digit', () => {
    expect(parseLoad('62,55')).toBeNull();
  });

  it('rejects more than one separator', () => {
    expect(parseLoad('6,2,5')).toBeNull();
    expect(parseLoad('1.000,5')).toBeNull();
  });

  it('rejects exponent notation', () => {
    expect(parseLoad('1e2')).toBeNull();
  });

  it('rejects a lone separator', () => {
    expect(parseLoad(',')).toBeNull();
    expect(parseLoad('.')).toBeNull();
  });
});

describe('formatLoad', () => {
  it('formats one decimal place with a comma', () => {
    expect(formatLoad(62500)).toBe('62,5');
  });

  it('drops the trailing zero decimal', () => {
    expect(formatLoad(60000)).toBe('60');
  });

  it('formats zero', () => {
    expect(formatLoad(0)).toBe('0');
  });

  it('formats the maximum load', () => {
    expect(formatLoad(999900)).toBe('999,9');
  });

  it('rounds loads that are not a multiple of 100 g to the nearest 100 g', () => {
    expect(formatLoad(62540)).toBe('62,5');
    expect(formatLoad(62560)).toBe('62,6');
    expect(formatLoad(59960)).toBe('60');
  });

  it('round-trips with parseLoad', () => {
    expect(formatLoad(parseLoad('62,5') ?? -1)).toBe('62,5');
  });
});

describe('the load step, with two decimals (user, 07/12/2026)', () => {
  it('reads up to two decimals', () => {
    expect(parseLoadStep('1,25')).toBe(1250);
    expect(parseLoadStep('2.5')).toBe(2500);
    expect(parseLoadStep('2')).toBe(2000);
    expect(parseLoadStep('0,05')).toBe(50);
    expect(parseLoadStep('1,255')).toBeNull();
    expect(parseLoadStep('')).toBeNull();
  });

  it('writes up to two decimals, without trailing zeros', () => {
    expect(formatLoadStep(1250)).toBe('1,25');
    expect(formatLoadStep(2500)).toBe('2,5');
    expect(formatLoadStep(2000)).toBe('2');
    expect(formatLoadStep(50)).toBe('0,05');
  });
});

describe('roundLoad', () => {
  it('brings a load to the 100 g the app keeps, a half going up', () => {
    expect(roundLoad(21250)).toBe(21300);
    expect(roundLoad(21240)).toBe(21200);
    expect(roundLoad(20000)).toBe(20000);
    expect(roundLoad(1250)).toBe(1300);
  });
});
