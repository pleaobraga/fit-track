import { StyleSheet, View } from 'react-native';

import type { DayEntry } from '@/db/repositories/planning';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

type MarkState = 'done' | 'incomplete' | 'planned' | 'absence';

function markState(entry: DayEntry): MarkState {
  if (entry.kind === 'absence') return 'absence';
  if (entry.kind === 'planned') return 'planned';
  return entry.status === 'completed' ? 'done' : 'incomplete';
}

const BORDER = 1.5;

type Props = {
  entry: DayEntry;
  /** `row` in the week and day views, the smaller `cell` in a day of the month. */
  size: 'row' | 'cell';
};

/**
 * The letter of the routine in a mark: filled yellow for a workout concluded, yellow outline for
 * one not concluded or in progress, grey outline for a planned one and outline in the danger
 * colour for an absence.
 */
export function DayMark({ entry, size }: Props) {
  const colors = useColors();
  const stateStyles = useThemedStyles(createStateStyles);
  const state = markState(entry);
  const letterColors: Record<MarkState, string> = {
    done: colors.onAccent,
    incomplete: colors.accent,
    planned: colors.textSecondary,
    absence: colors.danger,
  };
  return (
    <View
      testID={`day-mark-${state}`}
      style={[styles.base, size === 'row' ? styles.row : styles.cell, stateStyles[state]]}
    >
      <AppText
        variant="caption"
        color={letterColors[state]}
        style={[styles.letter, size === 'cell' && styles.letterCell]}
      >
        {entry.letter}
      </AppText>
    </View>
  );
}

const createStateStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    done: { backgroundColor: colors.accentFill, borderColor: colors.accentFill },
    incomplete: { backgroundColor: 'transparent', borderColor: colors.accent },
    planned: { backgroundColor: 'transparent', borderColor: colors.line3 },
    absence: { backgroundColor: 'transparent', borderColor: colors.danger },
  });

const styles = StyleSheet.create({
  base: {
    borderWidth: BORDER,
    borderRadius: radius.sm - 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { width: 30, height: 24 },
  // 20dp: two of them and their gap fit a month cell on a 360dp screen (see MonthView.test.tsx).
  cell: { width: 20, height: 20 },
  letterCell: { fontSize: 12, lineHeight: 16 },
  letter: { fontFamily: fontFamilies.condensedSemiBold, fontSize: 13, lineHeight: 16 },
});
