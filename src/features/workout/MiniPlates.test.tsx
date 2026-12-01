import { render, screen } from '@testing-library/react-native';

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
