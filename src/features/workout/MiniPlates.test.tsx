import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { colors } from '@/theme/tokens';

import { MiniPlates } from './MiniPlates';

// The drawing is hidden from screen readers (the row says the same in words), so the queries
// must look at hidden elements too.
const hidden = { includeHiddenElements: true };

it('draws one dumbbell per set', async () => {
  await render(<MiniPlates kinds={['warmup', 'work', 'work', 'work']} />);
  expect(screen.getAllByTestId('mini-plate', hidden)).toHaveLength(4);
});

it('draws nothing when there are no sets', async () => {
  await render(<MiniPlates kinds={[]} />);
  expect(screen.queryAllByTestId('mini-plate', hidden)).toHaveLength(0);
});

/** How many parts of the dumbbell (4 plates + center bar) are painted with this colour. */
function paintedWith(plate: ReturnType<typeof screen.getByTestId>, color: string): number {
  const parts = plate.queryAll(
    (node) => StyleSheet.flatten(node.props.style)?.backgroundColor === color,
    { includeSelf: true },
  );
  return parts.length;
}

it('draws a done set filled in its colour, and a set not done outlined', async () => {
  await render(<MiniPlates kinds={['warmup', 'work', 'work']} done={[true, true, false]} />);

  const [warmup, doneWork, pendingWork] = screen.getAllByTestId('mini-plate', hidden);
  if (!warmup || !doneWork || !pendingWork) throw new Error('three dumbbells expected');
  // Filled: 4 plates + 1 center bar = 5 filled parts; outlined: only the center bar (1 part) is filled.
  expect(paintedWith(warmup, colors.warmupSet)).toBe(5);
  expect(paintedWith(doneWork, colors.workSet)).toBe(5);
  expect(paintedWith(pendingWork, colors.workSet)).toBe(1);
  expect(paintedWith(pendingWork, 'transparent')).toBe(4);
});

it('draws every set outlined without `done`', async () => {
  await render(<MiniPlates kinds={['work', 'work']} />);

  for (const plate of screen.getAllByTestId('mini-plate', hidden)) {
    expect(paintedWith(plate, colors.workSet)).toBe(1);
    expect(paintedWith(plate, 'transparent')).toBe(4);
  }
});

it('highlights the active set with a tinted halo when `currentIndex` is given', async () => {
  await render(
    <MiniPlates kinds={['warmup', 'work', 'work']} done={[true, false, false]} currentIndex={1} />,
  );

  const plates = screen.getAllByTestId('mini-plate', hidden);
  expect(plates[1]).toHaveStyle({
    backgroundColor: colors.workSetTile,
    borderColor: colors.workSet,
  });
  expect(plates[0]).not.toHaveStyle({ backgroundColor: colors.warmupSetTile });
});
