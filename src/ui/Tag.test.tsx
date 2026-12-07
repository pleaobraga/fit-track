import { render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { Tag } from './Tag';

describe('Tag (mockup 187 · option 1)', () => {
  it('is a filled pill, one shade above the card, with no border of another colour', async () => {
    await render(<Tag label="Peito" />);

    expect(screen.getByTestId('tag')).toHaveStyle({
      backgroundColor: colors.surface2,
      borderColor: colors.surface2,
    });
    expect(screen.getByText('Peito')).toHaveStyle({ color: colors.textSecondary });
  });
});
