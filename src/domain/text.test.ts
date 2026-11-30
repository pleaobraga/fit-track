import { cleanName, matchesQuery, matchRanges, normalizeText } from '@/domain/text';

describe('cleanName', () => {
  it('trims and collapses inner whitespace, keeping case and accents', () => {
    expect(cleanName('  Ficha   Á\t1 ')).toBe('Ficha Á 1');
  });
});

describe('normalizeText', () => {
  it('strips accents, lowercases, trims and collapses spaces', () => {
    expect(normalizeText('  Tríceps   FRANCÊS ')).toBe('triceps frances');
  });

  it('makes accented and plain spellings equal', () => {
    expect(normalizeText('Bíceps')).toBe(normalizeText('biceps '));
  });

  it('handles decomposed accents', () => {
    expect(normalizeText('Tríceps')).toBe('triceps');
  });

  it('returns an empty string for blank input', () => {
    expect(normalizeText('   ')).toBe('');
  });
});

describe('matchRanges', () => {
  it('finds a prefix match', () => {
    expect(matchRanges('Remada alta', 'rem')).toEqual([[0, 3]]);
  });

  it('finds a match despite accents', () => {
    expect(matchRanges('Tríceps testa', 'tri')).toEqual([[0, 3]]);
  });

  it('returns an empty list when nothing matches', () => {
    expect(matchRanges('Voador', 'xyz')).toEqual([]);
  });

  it('returns an empty list for an empty query', () => {
    expect(matchRanges('Voador', '')).toEqual([]);
  });

  it('returns an empty list for a query that normalizes to empty', () => {
    expect(matchRanges('Voador', '   ')).toEqual([]);
  });

  it('returns positions in the original text after accented characters', () => {
    expect(matchRanges('Elevação pélvica', 'pelv')).toEqual([[9, 13]]);
  });

  it('keeps accented characters inside the match range', () => {
    expect(matchRanges('Elevação pélvica', 'vação')).toEqual([[3, 8]]);
    expect(matchRanges('Elevação pélvica', 'vacao')).toEqual([[3, 8]]);
  });

  it('returns every non-overlapping match from left to right', () => {
    expect(matchRanges('Remada remada REMADA', 'remada')).toEqual([
      [0, 6],
      [7, 13],
      [14, 20],
    ]);
    expect(matchRanges('aaaa', 'aa')).toEqual([
      [0, 2],
      [2, 4],
    ]);
  });

  it('works with decomposed accents in the text', () => {
    expect(matchRanges('Tríceps testa', 'triceps')).toEqual([[0, 8]]);
    expect(matchRanges('Tríceps testa', 'testa')).toEqual([[9, 14]]);
  });

  it('matches queries with repeated spaces against repeated spaces in the text', () => {
    expect(matchRanges('Puxada   alta', 'puxada  alta')).toEqual([[0, 13]]);
  });
});

describe('matchesQuery', () => {
  it('matches a query found in one of the fields', () => {
    expect(matchesQuery(['Puxada alta pela frente', 'Costas'], 'costas')).toBe(true);
  });

  it('matches everything for an empty query', () => {
    expect(matchesQuery(['Voador', 'Peito'], '')).toBe(true);
  });

  it('ignores accents and case', () => {
    expect(matchesQuery(['Tríceps testa'], 'TRICEPS')).toBe(true);
  });

  it('requires every word of the query to appear in some field', () => {
    expect(matchesQuery(['Puxada alta pela frente', 'Costas'], 'puxada costas')).toBe(true);
    expect(matchesQuery(['Voador', 'Peito'], 'voador costas')).toBe(false);
  });

  it('is false when no field matches', () => {
    expect(matchesQuery(['Voador', 'Peito'], 'agachamento')).toBe(false);
  });
});
