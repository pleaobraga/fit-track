import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';

import { colors } from '@/theme/tokens';

import { HeaderButton } from './HeaderButton';

function buttonStyle(name: string): ViewStyle {
  const button = screen.getByRole('button', { name });
  const style: unknown = button.props.style;
  return StyleSheet.flatten(
    typeof style === 'function' ? style({ pressed: false }) : style,
  ) as ViewStyle;
}

describe('HeaderButton', () => {
  it('draws the accent button by default and the dark one with variant dark', async () => {
    const onPress = jest.fn();
    await render(
      <>
        <HeaderButton label="Nova" icon="plus" onPress={onPress} />
        <HeaderButton label="Locais" icon="map-pin" variant="dark" onPress={onPress} />
      </>,
    );
    expect(buttonStyle('Nova').backgroundColor).toBe(colors.accentFill);
    expect(buttonStyle('Locais')).toMatchObject({
      backgroundColor: colors.surface1,
      borderColor: colors.line1,
      borderWidth: 1,
    });
    expect(screen.getByText('Locais')).toHaveStyle({ color: colors.text });
    expect(screen.getByText('Nova')).toHaveStyle({ color: colors.onAccent });
    await fireEvent.press(screen.getByRole('button', { name: 'Locais' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
