import { fireEvent, screen } from '@testing-library/react-native';

const layout = (width: number, height: number, x = 0) => ({
  nativeEvent: { layout: { x, y: 0, width, height } },
});

/**
 * Jest has no layout: the line under the load number of the set card stays hidden until its
 * measures arrive. This sends the ones of the card at 360 dp (a 224 wide value box, the unit column
 * from 160, "kg" 12 in and 19 wide) for a number `numberWidth` wide and a line `lineWidth` wide.
 * It does nothing when the card has no load line on the screen.
 */
export async function measureLoadLine(numberWidth = 34, lineWidth = 90): Promise<void> {
  const line = screen.queryByTestId('load-line', { includeHiddenElements: true });
  if (line === null) return;
  await fireEvent(screen.getByTestId('load-unit'), 'layout', layout(64, 56, 160));
  await fireEvent(screen.getByTestId('load-unit-text'), 'layout', layout(19, 22, 12));
  await fireEvent(screen.getByTestId('load-digits'), 'layout', layout(numberWidth, 54));
  await fireEvent(line, 'layout', layout(lineWidth, 26));
}
