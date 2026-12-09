/** The space between the name and the group tag, and between the tag and the text after it. */
export const TAG_GAP = 8; // spacing.sm

type Measures = {
  /** The width of the text column of the row. */
  rowWidth: number;
  /** The width of each line the name takes when it has the whole column. */
  nameLineWidths: readonly number[];
  tagWidth: number;
  /** The space between the name and the tag; `TAG_GAP` when left out. */
  gap?: number;
};

/**
 * The tag goes beside the name when the name fits on one line with the gap and the tag after it.
 * The measured line width is fractional and the screen draws the line on whole pixels, rounded up:
 * it is compared as drawn, so a name that only fits by a fraction does not push the tag out.
 */
export function tagFitsBeside({
  rowWidth,
  nameLineWidths,
  tagWidth,
  gap = TAG_GAP,
}: Measures): boolean {
  const [only] = nameLineWidths;
  return (
    nameLineWidths.length === 1 &&
    only !== undefined &&
    Math.ceil(only) + gap + tagWidth <= rowWidth
  );
}

/**
 * The width the name gets in a row with the tag beside it: the row less the gap and the tag. Nothing
 * when that is less than half the row, so a wide tag never squeezes the name into a narrow column.
 */
export function nameColumnBeside({
  rowWidth,
  tagWidth,
  gap = TAG_GAP,
}: {
  rowWidth: number;
  tagWidth: number;
  gap?: number;
}): number | undefined {
  const column = rowWidth - gap - tagWidth;
  return column >= rowWidth / 2 ? column : undefined;
}

/**
 * A name that does not fit on one line with the tag keeps the tag beside it when, in the column
 * beside the tag, it takes no more lines than it has (user, 08/12/2026: "ao lado se couber").
 * Until that column is measured the tag goes below.
 */
export function wrapsBeside({
  lineCountBeside,
  nameLines,
}: {
  lineCountBeside: number | undefined;
  nameLines: number;
}): boolean {
  return lineCountBeside !== undefined && lineCountBeside <= nameLines;
}

/** A text is cut when, with the whole width, it takes more lines than the screen gives it. */
export function isCut(lineCount: number | undefined, limit: number | undefined): boolean {
  return lineCount !== undefined && limit !== undefined && lineCount > limit;
}
