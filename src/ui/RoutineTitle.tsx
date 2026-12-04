import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';

import { splitTitleVariation } from '@/domain/workouts/titles';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';

import { AppText } from './AppText';

type Props = {
  /** Routine title, e.g. "Ficha A, variação A1", "Ficha A, Inferiores" or "Ficha C". */
  title: string;
  /** Typography variant for the routine name. Defaults to "title". */
  variant?: 'title' | 'heading' | 'body';
  /** Maximum lines for the routine name text. */
  numberOfLines?: number;
  textStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
};

/**
 * Displays a routine name with its variation as a compact accent tag instead of a comma
 * (e.g. "Ficha A" + [A1] or "Ficha A" + [Inferiores]), matching mockup 109 across the whole app.
 */
export function RoutineTitle({ title, variant = 'title', numberOfLines, textStyle, style }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { name, variation } = splitTitleVariation(title);
  const singleLine = numberOfLines === 1;
  return (
    <View style={[singleLine ? styles.singleRow : styles.wrapRow, style]}>
      <AppText
        variant={variant}
        numberOfLines={numberOfLines}
        style={[singleLine && styles.shrinkName, textStyle]}
      >
        {name}
      </AppText>
      {variation ? (
        <View style={[styles.tag, variant === 'title' ? styles.tagTitle : styles.tagCompact]}>
          <AppText variant="caption" color={colors.accent} numberOfLines={1} style={styles.tagText}>
            {variation}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    wrapRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: spacing.sm,
      rowGap: 4,
    },
    singleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minWidth: 0,
    },
    shrinkName: { flexShrink: 1 },
    tag: {
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.accent,
      backgroundColor: colors.accentTile,
      flexShrink: 0,
    },
    tagTitle: { paddingHorizontal: 8, paddingVertical: 2 },
    tagCompact: { paddingHorizontal: 6, paddingVertical: 1 },
    tagText: { fontFamily: fontFamilies.semiBold },
  });
