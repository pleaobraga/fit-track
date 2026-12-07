import { fireEvent, screen, within } from '@testing-library/react-native';

import { renderWithProviders } from '@/testing/renderWithProviders';
import { colors } from '@/theme/tokens';

import { ArchivedLink } from './ArchivedLink';

describe('ArchivedLink (mockup 154)', () => {
  it('shows the icon in a tile and the count in a pill beside the chevron', async () => {
    await renderWithProviders(
      <ArchivedLink label="Fichas arquivadas" count={3} onPress={jest.fn()} />,
    );

    const link = screen.getByRole('button', { name: 'Fichas arquivadas (3)' });
    expect(within(link).getByText('Fichas arquivadas')).toBeOnTheScreen();
    expect(within(link).queryByText(/\(3\)/)).not.toBeOnTheScreen();
    expect(within(link).getByTestId('archived-tile')).toHaveStyle({
      backgroundColor: colors.surface1,
      borderColor: colors.line1,
    });
    const pill = within(link).getByTestId('archived-count');
    expect(pill).toHaveStyle({ backgroundColor: colors.surface2 });
    expect(within(pill).getByText('3')).toBeOnTheScreen();
  });

  it('keeps the label on one line, so a big count never pushes the chevron out', async () => {
    await renderWithProviders(
      <ArchivedLink label="Exercícios arquivados" count={128} onPress={jest.fn()} />,
    );

    expect(screen.getByText('Exercícios arquivados')).toHaveProp('numberOfLines', 1);
    expect(screen.getByText('Exercícios arquivados')).toHaveStyle({ flexShrink: 1 });
  });

  it('calls onPress', async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <ArchivedLink label="Fichas arquivadas" count={1} onPress={onPress} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Fichas arquivadas (1)' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
