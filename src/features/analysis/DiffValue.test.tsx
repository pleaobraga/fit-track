import { render, screen } from '@testing-library/react-native';

import type { Diff } from '@/domain/analysis/comparison';
import { colors } from '@/theme/tokens';

import { DiffValue } from './DiffValue';

const up: Diff = { direction: 'up', text: '5 kg', spoken: '5 kg a mais' };
const down: Diff = { direction: 'down', text: '2 reps', spoken: '2 repetições a menos' };
const same: Diff = { direction: 'same', text: '=', spoken: 'igual' };

it('draws an up triangle in green, a down one in red, and a faint "=" for no change, read aloud', async () => {
  const { rerender } = await render(<DiffValue diff={up} />);
  expect(screen.getByTestId('diff-up')).toBeOnTheScreen();
  expect(screen.getByText('5 kg')).toHaveStyle({ color: colors.up, fontSize: 11 });
  expect(screen.getByLabelText('5 kg a mais')).toBeOnTheScreen();

  await rerender(<DiffValue diff={down} />);
  expect(screen.getByTestId('diff-down')).toBeOnTheScreen();
  expect(screen.getByText('2 reps')).toHaveStyle({ color: colors.danger });
  expect(screen.getByLabelText('2 repetições a menos')).toBeOnTheScreen();

  await rerender(<DiffValue diff={same} />);
  expect(screen.queryByTestId('diff-up')).toBeNull();
  expect(screen.queryByTestId('diff-down')).toBeNull();
  expect(screen.getByText('=')).toHaveStyle({ color: colors.textFaint });
  expect(screen.getByLabelText('igual')).toBeOnTheScreen();
});
