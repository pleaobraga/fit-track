import { fireEvent, render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { LoadTypeSelector } from './LoadTypeSelector';

describe('LoadTypeSelector', () => {
  it('is a bordered button with the text and the accessible name it is given', async () => {
    const onPress = jest.fn();
    await render(
      <LoadTypeSelector
        text="cada lado"
        accessibilityLabel="Tipo de carga: cada lado"
        onPress={onPress}
      />,
    );

    const button = screen.getByRole('button', { name: 'Tipo de carga: cada lado' });
    expect(button).toHaveStyle({ borderWidth: 1, borderColor: colors.line3, paddingLeft: 8 });
    expect(screen.getByText('cada lado')).toBeOnTheScreen();
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('uses the smaller type and keeps to one line in a column title', async () => {
    await render(
      <LoadTypeSelector
        compact
        text="Peso total"
        accessibilityLabel="Tipo de carga: peso total"
        onPress={jest.fn()}
      />,
    );

    // Mockup 139: caption type on one line, 5 dp above and below (about 29 dp tall).
    expect(screen.getByRole('button', { name: 'Tipo de carga: peso total' })).toHaveStyle({
      paddingVertical: 5,
      paddingLeft: 8,
      paddingRight: 3,
    });
    expect(screen.getByText('Peso total').props.numberOfLines).toBe(1);
  });
});
