import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { slopTo48 } from '@/ui/touch';

/** Monday = 1 ... Sunday = 7, as the routine rules number them. */
const DAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];

type Props = { selected: number[]; onToggle: (weekday: number) => void };

/** Seven toggle buttons, one per day of the week, from Monday to Sunday. */
export function WeekdayButtons({ selected, onToggle }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.row}>
      {DAYS.map((label, index) => {
        const weekday = index + 1;
        const on = selected.includes(weekday);
        return (
          <Pressable
            key={label}
            accessibilityRole="togglebutton"
            accessibilityState={{ selected: on }}
            onPress={() => onToggle(weekday)}
            // 44 dp drawn; the touch reaches 48 dp up and down (validation point F). Across, the seven
            // days fill the row.
            hitSlop={{ top: slopTo48(44), bottom: slopTo48(44) }}
            style={[styles.day, on && styles.on]}
          >
            <AppText
              variant="label"
              color={on ? colors.onAccent : colors.textSecondary}
              style={on && styles.textOn}
            >
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    // Seven 44 pt buttons fill the 320 pt of a 360 dp screen with 2 pt between them.
    row: { flexDirection: 'row', gap: 2, marginTop: 8 },
    day: {
      flex: 1,
      minHeight: 44,
      borderRadius: radius.md,
      backgroundColor: colors.surface2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    on: { backgroundColor: colors.accentFill },
    textOn: { fontFamily: fontFamilies.semiBold },
  });
