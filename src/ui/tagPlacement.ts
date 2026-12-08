/** The space between the name and the group tag, and between the tag and the text after it. */
export const TAG_GAP = 8; // spacing.sm

type Measures = {
  /** The width of the text column of the row. */
  rowWidth: number;
  /** The width of each line the name takes when it has the whole column. */
  nameLineWidths: readonly number[];
  tagWidth: number;
};

/**
 * The tag goes beside the name when the name fits on one line with the gap and the tag after it.
 * The measured line width is fractional and the screen draws the line on whole pixels, rounded up:
 * it is compared as drawn, so a name that only fits by a fraction does not push the tag out.
 */
export function tagFitsBeside({ rowWidth, nameLineWidths, tagWidth }: Measures): boolean {
  const [only] = nameLineWidths;
  return (
    nameLineWidths.length === 1 &&
    only !== undefined &&
    Math.ceil(only) + TAG_GAP + tagWidth <= rowWidth
  );
}

/** A text is cut when, with the whole width, it takes more lines than the screen gives it. */
export function isCut(lineCount: number | undefined, limit: number | undefined): boolean {
  return lineCount !== undefined && limit !== undefined && lineCount > limit;
}
