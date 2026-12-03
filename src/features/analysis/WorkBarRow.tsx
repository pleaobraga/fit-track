import { StyleSheet, View } from 'react-native';

import { spokenSeconds, type Diff } from '@/domain/analysis/comparison';
import { formatWork } from '@/domain/analysis/work';
import { formatSetTime } from '@/domain/measure';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { DiffValue } from './DiffValue';

type Props = {
  label: string;
  /** In gram-repetitions, as the queries give it. */
  work: number;
  /** The share of the biggest work of the list; the callers may hand in 0, 1, a bit more, or NaN. */
  fraction: number;
  /** The total time of an exercise done by time, which has no work to show. */
  timedSeconds?: number | null;
  /** A second line under the bar (mockup 37, ".l2"): a note on the left, the difference on the right. */
  footer?: { note: string; diff: Diff | null; spoken: string };
};

function clampFraction(fraction: number): number {
  return Number.isNaN(fraction) ? 0 : Math.min(1, Math.max(0, fraction));
}

/**
 * One line of a work comparison: the label, the work, and a bar as long as its share of the
 * biggest one (mockup 15, ".hb"). With no work there is no bar; an exercise done by time shows
 * its total time instead. The row is one element for a screen reader: "Supino reto, 560 kg", and
 * with a footer "Quadríceps, 12.400 kg, 15 séries, 1.150 kg a mais que na semana anterior".
 */
export function WorkBarRow({ label, work, fraction, timedSeconds, footer }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const hasWork = work > 0;
  const timed = !hasWork && timedSeconds !== undefined && timedSeconds !== null;
  const value = timed ? formatSetTime(timedSeconds) : formatWork(work);
  const spokenValue = timed ? spokenSeconds(timedSeconds) : value;
  const valueColor = hasWork ? colors.text : timed ? colors.textMuted : colors.textFaint;
  return (
    <View
      accessible
      accessibilityLabel={
        footer === undefined
          ? `${label}, ${spokenValue}`
          : `${label}, ${spokenValue}, ${footer.spoken}`
      }
      style={styles.row}
    >
      <View style={styles.line}>
        <AppText
          variant="label"
          color={hasWork ? colors.text : colors.textSecondary}
          style={styles.label}
          numberOfLines={1}
        >
          {label}
        </AppText>
        <AppText variant="label" color={valueColor} style={styles.value}>
          {value}
        </AppText>
      </View>
      {hasWork ? (
        <View
          testID="work-bar"
          style={[styles.bar, { width: `${clampFraction(fraction) * 100}%` }]}
        />
      ) : null}
      {footer !== undefined ? (
        <View style={styles.footer}>
          <AppText variant="caption" color={colors.textMuted}>
            {footer.note}
          </AppText>
          {footer.diff !== null ? <DiffValue diff={footer.diff} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    // The border is the baseline the bars grow from; rows that touch draw it as one line.
    row: { paddingVertical: 6, borderLeftWidth: 1, borderLeftColor: colors.line2 },
    line: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingLeft: 8 },
    label: { flexShrink: 1 },
    value: { fontFamily: fontFamilies.semiBold },
    footer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 4,
      paddingLeft: 8,
    },
    bar: {
      height: 10,
      marginTop: 4,
      borderTopRightRadius: 4,
      borderBottomRightRadius: 4,
      backgroundColor: colors.accent,
    },
  });
