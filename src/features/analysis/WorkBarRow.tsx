import { StyleSheet, View } from 'react-native';

import { spokenSeconds, type Diff } from '@/domain/analysis/comparison';
import { formatWork } from '@/domain/analysis/work';
import { formatSetTime } from '@/domain/measure';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { DiffValue } from './DiffValue';

type Props = {
  label: string;
  /** In gram-repetitions, as the queries give it. */
  work: number;
  /** The share of the biggest work of the list; the callers may hand in 0, 1, a bit more, or NaN. */
  fraction: number;
  /** Fill colour of the progress bar (defaults to `colors.accent`; `colors.warmup` for muscle groups in 97). */
  barColor?: string;
  /** Draws a top hairline `line1` divider between stacked items inside a card (mockup 100 Option 2). */
  divided?: boolean;
  /** The total time of an exercise done by time, which has no work to show. */
  timedSeconds?: number | null;
  /** A second line under the bar (mockup 37, ".l2"): a note on the left, the difference on the right. */
  footer?: { note: string; diff: Diff | null; spoken: string };
};

function clampFraction(fraction: number): number {
  return Number.isNaN(fraction) ? 0 : Math.min(1, Math.max(0, fraction));
}

/**
 * One line of a work comparison (mockups 97 and 100 Option 2): label, work, rounded progress bar
 * over a surface0 track, 12 dp vertical padding and optional hairline top divider.
 */
export function WorkBarRow({
  label,
  work,
  fraction,
  barColor,
  divided = false,
  timedSeconds,
  footer,
}: Props) {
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
      style={[styles.row, divided && styles.divided]}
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
        <View style={styles.track}>
          <View
            testID="work-bar"
            style={[
              styles.bar,
              {
                width: `${clampFraction(fraction) * 100}%`,
                backgroundColor: barColor ?? colors.accent,
              },
            ]}
          />
        </View>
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
    // 12 dp vertical padding per row + subtle line1 divider (mockup 100 Option 2).
    row: { paddingVertical: 12 },
    divided: { borderTopWidth: 1, borderTopColor: colors.line1 },
    line: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
    label: { flexShrink: 1, fontFamily: fontFamilies.semiBold },
    value: { fontFamily: fontFamilies.semiBold },
    footer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 5,
    },
    track: {
      height: 7,
      marginTop: 6,
      borderRadius: radius.full,
      backgroundColor: colors.surface0,
      overflow: 'hidden',
    },
    bar: {
      height: '100%',
      borderRadius: radius.full,
    },
  });
