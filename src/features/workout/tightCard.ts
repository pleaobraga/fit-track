/** The gap between the dumbbell bar and the set card, loose and tight (mockup 248 · opção 1). */
export const BAR_GAP = { loose: 28, tight: 12 } as const;
/** The gap between the rows of the set card, loose and tight. */
export const CARD_ROW_GAP = { loose: 10, tight: 8 } as const;
/** Gaps between the card's rows at most: header, technique line, parts strip, the numbers. */
const CARD_ROW_GAPS = 3;
/** What the tight gaps save at most, in dp. */
export const TIGHT_SAVING =
  BAR_GAP.loose - BAR_GAP.tight + CARD_ROW_GAPS * (CARD_ROW_GAP.loose - CARD_ROW_GAP.tight);

/**
 * Whether the set screen tightens its gaps (mockup 248 · opção 1): when its content is taller than
 * the room it has. Once tight, it compares the height the content would have loose, so the gaps do
 * not flip back and forth; until both heights are known it stays as it was.
 */
export function needsTight(content: number, viewport: number, tight: boolean): boolean {
  if (content <= 0 || viewport <= 0) return tight;
  const loose = tight ? content + TIGHT_SAVING : content;
  return loose > viewport + 0.5;
}
