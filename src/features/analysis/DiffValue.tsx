import { StyleSheet, View } from 'react-native';

import type { Diff } from '@/domain/analysis/comparison';
import { useColors } from '@/theme/ThemeProvider';
import { fontFamilies, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { DiffTriangle } from '@/ui/DiffTriangle';

/**
 * How a number compares with the one it is compared to: a triangle and the difference, or a faint
 * "=". `medium` is the size of a row's figure (the comparison of the workout analysis, mockup 195).
 */
export function DiffValue({ diff, size = 'small' }: { diff: Diff; size?: 'small' | 'medium' }) {
  const colors = useColors();
  const { direction } = diff;
  return (
    <View accessible accessibilityLabel={diff.spoken} style={styles.row}>
      {direction === 'same' ? (
        <AppText
          variant="caption"
          color={colors.textFaint}
          style={[styles.text, size === 'medium' && styles.medium]}
        >
          =
        </AppText>
      ) : (
        <>
          <DiffTriangle direction={direction} />
          <AppText
            variant="caption"
            color={direction === 'up' ? colors.up : colors.danger}
            style={[styles.text, size === 'medium' && styles.medium]}
          >
            {diff.text}
          </AppText>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  text: { fontFamily: fontFamilies.semiBold, fontSize: 11, lineHeight: 16 },
  medium: { fontSize: 15, lineHeight: 21 },
});
