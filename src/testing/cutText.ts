import { fireEvent, screen } from '@testing-library/react-native';

/** A text layout event as the native side sends it, one width per line. */
export const textLayout = (...widths: number[]) => ({
  nativeEvent: { lines: widths.map((width) => ({ width })) },
});

/**
 * Has the hidden copy `measureTestID` (of `CutText`, `NameWithTag` or `RoutineTitle`) report
 * `lines` lines: 3 cuts a text of two lines, 1 leaves it whole. For tests only.
 */
export async function measureLines(measureTestID: string, lines: number): Promise<void> {
  const copies = screen.getAllByTestId(measureTestID, { includeHiddenElements: true });
  for (const copy of copies) {
    await fireEvent(copy, 'textLayout', textLayout(...Array.from({ length: lines }, () => 300)));
  }
}
