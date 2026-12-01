import { StyleSheet, View } from 'react-native';

import type { LastTimeLine } from '@/domain/workouts/lastTimeLine';
import { colors, fontFamilies, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { DIFF_COLOR, DiffTriangle } from '@/ui/DiffTriangle';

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
          <DiffTriangle direction={diff.direction} />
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
});
