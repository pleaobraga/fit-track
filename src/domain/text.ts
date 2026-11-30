const COMBINING_MARKS = /\p{M}/gu;
const WHITESPACE = /\s/u;

/** Lowercases, strips accents, trims and collapses repeated whitespace. */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/gu, ' ');
}

/** Trims and collapses inner runs of whitespace, keeping case and accents. */
export function cleanName(value: string): string {
  return value.trim().replace(/\s+/gu, ' ');
}

/** One normalized character together with the span it covers in the original text. */
type MappedChar = { char: string; start: number; end: number };

/**
 * Normalizes `text` the same way as `normalizeText` (without trimming) while
 * remembering, for each output character, which span of the original it came from.
 */
function mapNormalized(text: string): MappedChar[] {
  const mapped: MappedChar[] = [];
  let index = 0;
  for (const codePoint of text) {
    const start = index;
    const end = index + codePoint.length;
    index = end;

    if (WHITESPACE.test(codePoint)) {
      const last = mapped[mapped.length - 1];
      if (last?.char === ' ') {
        last.end = end;
      } else {
        mapped.push({ char: ' ', start, end });
      }
      continue;
    }

    const normalized = codePoint.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase();
    if (normalized === '') {
      // A combining mark: it belongs to the character before it.
      const last = mapped[mapped.length - 1];
      if (last) last.end = end;
      continue;
    }
    for (const char of normalized) {
      mapped.push({ char, start, end });
    }
  }
  return mapped;
}

/**
 * Finds every non-overlapping match of `query` in `text`, ignoring case and accents.
 * Returns `[start, end)` positions in the original text.
 */
export function matchRanges(text: string, query: string): [start: number, end: number][] {
  const needle = normalizeText(query);
  if (needle === '') return [];

  const mapped = mapNormalized(text);
  const haystack = mapped.map((m) => m.char).join('');
  const ranges: [number, number][] = [];

  // Positions in `haystack` are in UTF-16 units; build a unit -> mapped index lookup.
  const unitToMapped: number[] = [];
  mapped.forEach((m, i) => {
    for (let k = 0; k < m.char.length; k += 1) unitToMapped.push(i);
  });

  let from = 0;
  while (from <= haystack.length - needle.length) {
    const found = haystack.indexOf(needle, from);
    if (found === -1) break;
    const first = mapped[unitToMapped[found] ?? -1];
    const last = mapped[unitToMapped[found + needle.length - 1] ?? -1];
    if (first && last) ranges.push([first.start, last.end]);
    from = found + needle.length;
  }
  return ranges;
}

/**
 * True when every word of `query` appears in at least one of `fields`,
 * ignoring case and accents. An empty query matches everything.
 */
export function matchesQuery(fields: string[], query: string): boolean {
  const normalizedQuery = normalizeText(query);
  if (normalizedQuery === '') return true;

  const normalizedFields = fields.map(normalizeText);
  return normalizedQuery
    .split(' ')
    .every((word) => normalizedFields.some((field) => field.includes(word)));
}
