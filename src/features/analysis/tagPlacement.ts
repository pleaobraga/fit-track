/** The space between the name and the group tag, and between the tag and the text after it. */
export const TAG_GAP = 8; // spacing.sm

type Measures = {
  /** The width of the text column of the row. */
  rowWidth: number;
  /** The width of each line the name takes when it has the whole column. */
  nameLineWidths: readonly number[];
  tagWidth: number;
};

/** The tag goes beside the name when the name fits on one line with the gap and the tag after it. */
export function tagFitsBeside({ rowWidth, nameLineWidths, tagWidth }: Measures): boolean {
  const [only] = nameLineWidths;
  return nameLineWidths.length === 1 && only !== undefined && only + TAG_GAP + tagWidth <= rowWidth;
}
