import { render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { PositionChip } from './PositionChip';

it('writes 3º and darkens the chip of a changed row', async () => {
  const { rerender } = await render(<PositionChip position={3} />);
  expect(screen.getByText('3º')).toBeOnTheScreen();
  expect(screen.getByTestId('position-chip')).toHaveStyle({
    backgroundColor: colors.surface2,
    height: 24,
    borderRadius: 8,
  });
  await rerender(<PositionChip position={3} changed />);
  expect(screen.getByTestId('position-chip')).toHaveStyle({ backgroundColor: colors.surface3 });
});
