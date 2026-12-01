import { StyleSheet, View } from 'react-native';

import type { LastTimeLine, ValueDiff } from '@/domain/workouts/lastTimeLine';
import { colors, fontFamilies, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

/** Width and height of a triangle: wide enough to read as an arrow next to 13-point text. */
const TRIANGLE_WIDTH = 9;
const TRIANGLE_HEIGHT = 8;

const DIFF_COLOR = { up: colors.up, down: colors.danger } as const;

/** A filled triangle drawn with borders: no font glyph, so it looks the same on every phone. */
function Triangle({ direction }: { direction: ValueDiff['direction'] }) {
  const color = DIFF_COLOR[direction];
  return (
    <View
      testID={`diff-${direction}`}
      style={
        direction === 'up'
          ? { ...styles.triangle, ...styles.pointsUp, borderBottomColor: color }
          : { ...styles.triangle, ...styles.pointsDown, borderTopColor: color }
      }
    />
  );
}

/**
 * The "last time" line of the set card: what the same set was last time, then a triangle with its
 * unit for each value that is not the same now. It reads as one sentence to a screen reader.
 */
export function LastTimeRow({ line }: { line: LastTimeLine }) {
  return (
    <View accessible accessibilityLabel={line.spoken} style={styles.row}>
      <AppText variant="label" color={colors.textMuted}>
        {line.lastText}
      </AppText>
      {line.diffs.map((diff) => (
        <View key={diff.field} style={styles.diff}>
          <Triangle direction={diff.direction} />
          <AppText variant="label" color={DIFF_COLOR[diff.direction]} style={styles.diffText}>
            {diff.text}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // The line is always there, so the card keeps its height; a larger system font may grow it.
  row: {
    minHeight: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  diff: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  diffText: { fontFamily: fontFamilies.semiBold },
  triangle: {
    width: 0,
    height: 0,
    borderLeftWidth: TRIANGLE_WIDTH / 2,
    borderRightWidth: TRIANGLE_WIDTH / 2,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  pointsUp: { borderBottomWidth: TRIANGLE_HEIGHT },
  pointsDown: { borderTopWidth: TRIANGLE_HEIGHT },
});
