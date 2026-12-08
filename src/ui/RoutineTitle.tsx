import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';

import type { TitleParts } from '@/domain/workouts/titles';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';

import { AppText } from './AppText';
import { cutMeasureStyle, useCutLines } from './CutText';

export type RoutineTitleProps = {
  /** The routine name and its variation ("Ficha A" + "A1", "Ficha A" + "Inferiores", "Ficha C"). */
  parts: TitleParts;
  /** Typography variant for the routine name. Defaults to "title"; "caption" is for a line of a list. */
  variant?: 'title' | 'heading' | 'body' | 'caption';
  /** Colour of the routine name; the tag keeps the accent. */
  color?: string;
  /** Maximum lines for the routine name text. */
  numberOfLines?: number;
  /**
   * The tag goes to the line below when the name leaves no room for it, also with a one-line name
   * (mockup 140). Left out, a one-line name is cut to keep the tag on its line.
   */
  tagWraps?: boolean;
  testID?: string;
  /** Told when the answer changes: the name takes more lines than `numberOfLines` (mockup 223). */
  onCutChange?: (cut: boolean) => void;
  textStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
};

/**
 * Displays a routine name with its variation as a compact accent tag instead of a comma
 * (e.g. "Ficha A" + [A1] or "Ficha A" + [Inferiores]), matching mockup 109 across the whole app.
 */
export function RoutineTitle({
  parts,
  variant = 'title',
  color,
  numberOfLines,
  tagWraps = false,
  textStyle,
  style,
  testID,
  onCutChange,
}: RoutineTitleProps) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { name, variation } = parts;
  const oneLineName = numberOfLines === 1;
  const singleLine = oneLineName && !tagWraps;
  const measureName = useCutLines(numberOfLines, onCutChange);
  return (
    <View
      testID={testID}
      style={[
        singleLine ? styles.singleRow : styles.wrapRow,
        tagWraps && styles.wrapRowCompact,
        style,
      ]}
    >
      <AppText
        variant={variant}
        color={color}
        numberOfLines={numberOfLines}
        // Alone on its line, a one-line name longer than the row is cut instead of running out.
        style={[oneLineName && styles.shrinkName, textStyle]}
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
      {onCutChange ? (
        // The whole name with the whole width of the title, out of sight, only to be measured.
        <View
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          style={cutMeasureStyle.measure}
        >
          <AppText
            variant={variant}
            testID={testID === undefined ? undefined : `${testID}-measure`}
            style={textStyle}
            onTextLayout={measureName}
          >
            {name}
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
    // The gap of the one-line row, for the titles that are not the big one of a screen.
    wrapRowCompact: { columnGap: 6, rowGap: 2 },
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
