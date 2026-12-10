import { Pressable, StyleSheet, View } from 'react-native';
import type { BottomTabBarButtonProps } from 'expo-router/js-tabs';

import { useThemedStyles } from '@/theme/ThemeProvider';
import type { ColorPalette } from '@/theme/tokens';

/**
 * One tab of the bottom bar. The tab in use gets the accent bar along the top edge, as in the
 * mockups. The navigator hands over the accessibility fields, which are passed on untouched.
 */
export function TabBarButton(props: BottomTabBarButtonProps) {
  const { children, onPress, onLongPress, testID, style, role } = props;
  const selected = props['aria-selected'] === true;
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      role={role}
      aria-label={props['aria-label']}
      aria-selected={selected}
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[style, styles.tab]}
    >
      {selected ? <View testID="tab-indicator" style={styles.indicator} /> : null}
      {children}
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    // The navigator pads each tab 5 dp on every side; with seven tabs of 51 dp the label needs the
    // whole width ("Calendário" takes about 47 dp at 10 pt), so the sides are not padded.
    tab: { paddingTop: 10, paddingHorizontal: 0 },
    indicator: {
      position: 'absolute',
      top: 0,
      alignSelf: 'center',
      width: 24,
      height: 3,
      borderBottomLeftRadius: 2,
      borderBottomRightRadius: 2,
      backgroundColor: colors.accent,
    },
  });
