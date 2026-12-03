import { Pressable, StyleSheet } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

/** The selector is 30 × 56 dp, under the touch size: this much more is touchable on every side. */
const UNIT_HIT_SLOP = 8;
/** The selector grows with the system font only up to this much, so the number beside it keeps its room (see `MIN_NUMBER_SCALE`). */
const UNIT_MAX_FONT_SCALE = 1.15;

type Props = { unit: 'reps' | 'min'; onPress: () => void };

/** The unit beside a number as a button with a chevron: it opens the choice of measure. */
export function UnitSelector({ unit, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Medida desta série: ${unit === 'min' ? 'tempo' : 'repetições'}`}
      onPress={onPress}
      hitSlop={UNIT_HIT_SLOP}
      style={({ pressed }) => [styles.selector, pressed && styles.pressed]}
    >
      <AppText
        variant="label"
        color={colors.textSecondary}
        style={styles.unit}
        maxFontSizeMultiplier={UNIT_MAX_FONT_SCALE}
      >
        {unit}
      </AppText>
      <Icon name="chevron-down" size={14} color={colors.textSecondary} />
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    pressed: { backgroundColor: colors.surface3 },
    unit: { fontSize: 16, lineHeight: 22 },
    selector: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 1,
      paddingVertical: 3,
      paddingLeft: 6,
      paddingRight: 2,
      borderWidth: 1,
      borderColor: colors.line3,
      borderRadius: radius.sm,
    },
  });
