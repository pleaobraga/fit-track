import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { colors } from '@/theme/tokens';

import { MiniPlates } from './MiniPlates';

// The drawing is hidden from screen readers (the row says the same in words), so the queries
// must look at hidden elements too.
const hidden = { includeHiddenElements: true };

it('draws one plate per set', async () => {
  await render(<MiniPlates kinds={['warmup', 'work', 'work', 'work']} />);
  expect(screen.getAllByTestId('mini-plate', hidden)).toHaveLength(4);
});

it('draws nothing when there are no sets', async () => {
  await render(<MiniPlates kinds={[]} />);
  expect(screen.queryAllByTestId('mini-plate', hidden)).toHaveLength(0);
});

/** How many parts of the drawing (weights and handle) are painted with this colour. */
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
  if (!warmup || !doneWork || !pendingWork) throw new Error('three plates expected');
  // Filled: both weights and the handle in the colour of the kind; outlined: no part in it.
  expect(paintedWith(warmup, colors.warmup)).toBe(3);
  expect(paintedWith(doneWork, colors.accent)).toBe(3);
  expect(paintedWith(pendingWork, colors.accent)).toBe(0);
  expect(paintedWith(pendingWork, colors.background)).toBe(2);
});

it('draws every set outlined without `done`', async () => {
  await render(<MiniPlates kinds={['work', 'work']} />);

  for (const plate of screen.getAllByTestId('mini-plate', hidden)) {
    expect(paintedWith(plate, colors.accent)).toBe(0);
  }
});
