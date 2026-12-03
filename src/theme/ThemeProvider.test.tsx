import { fireEvent, screen } from '@testing-library/react-native';
import { Pressable, Text, View } from 'react-native';

import { updateSettings } from '@/db/repositories/settings';
import { createTestDb } from '@/db/testing/createTestDb';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { THEMES } from './themes';
import { useTheme, useThemedStyles } from './ThemeProvider';

function Probe() {
  const { themeId, colors, setThemeId } = useTheme();
  const styles = useThemedStyles((palette) => ({
    box: { backgroundColor: palette.background },
  }));
  return (
    <View testID="box" style={styles.box}>
      <Text testID="theme-id">{themeId}</Text>
      <Text testID="accent">{colors.accent}</Text>
      <Pressable onPress={() => setThemeId(themeId === 'ocean' ? 'classic' : 'ocean')}>
        <Text>toggle</Text>
      </Pressable>
    </View>
  );
}

describe('ThemeProvider', () => {
  it('defaults to the Ocean theme and repaints live when switched to Classic', async () => {
    await renderWithProviders(<Probe />);

    expect(screen.getByTestId('theme-id')).toHaveTextContent('ocean');
    expect(screen.getByTestId('accent')).toHaveTextContent(THEMES.ocean.colors.accent);
    expect(screen.getByTestId('box')).toHaveStyle({
      backgroundColor: THEMES.ocean.colors.background,
    });

    await fireEvent.press(screen.getByText('toggle'));

    expect(screen.getByTestId('theme-id')).toHaveTextContent('classic');
    expect(screen.getByTestId('accent')).toHaveTextContent(THEMES.classic.colors.accent);
    expect(screen.getByTestId('box')).toHaveStyle({
      backgroundColor: THEMES.classic.colors.background,
    });
  });

  it('starts in the theme saved in the database', async () => {
    const db = createTestDb();
    updateSettings(db, { theme: 'classic' });
    await renderWithProviders(<Probe />, { db });

    expect(screen.getByTestId('theme-id')).toHaveTextContent('classic');
    expect(screen.getByTestId('box')).toHaveStyle({
      backgroundColor: THEMES.classic.colors.background,
    });
  });
});
