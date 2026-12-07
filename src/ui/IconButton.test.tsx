import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/testing/renderWithProviders';
import { colors } from '@/theme/tokens';

import { IconButton } from './IconButton';

describe('IconButton (mockup 159)', () => {
  it('is the bordered square of the workout screens, so the app has one kind of header button', async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <IconButton icon="back" onPress={onPress} accessibilityLabel="Voltar" />,
    );

    const button = screen.getByRole('button', { name: 'Voltar' });
    expect(button).toHaveStyle({
      width: 44,
      height: 44,
      borderWidth: 1,
      borderColor: colors.line2,
      backgroundColor: colors.surface1,
    });
    // Drawn 44 dp; the touch reaches 48 dp (validation point F).
    expect(button.props.hitSlop).toBe(2);
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
