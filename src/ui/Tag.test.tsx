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

  it('cuts its label at one line', async () => {
    await render(<Tag label="Músculos profundos do core" />);
    expect(screen.getByText('Músculos profundos do core')).toHaveProp('numberOfLines', 1);
  });

  it('shows the whole label when asked', async () => {
    await render(<Tag label="Músculos profundos do core" whole />);
    expect(screen.getByText('Músculos profundos do core').props.numberOfLines).toBeUndefined();
  });

  it('never grows past its container', async () => {
    await render(<Tag label="Peito" />);
    expect(screen.getByTestId('tag')).toHaveStyle({ maxWidth: '100%', flexShrink: 1 });
  });
});
