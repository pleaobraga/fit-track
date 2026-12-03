import { StyleSheet, View } from 'react-native';

import type { Diff } from '@/domain/analysis/comparison';
import { useColors } from '@/theme/ThemeProvider';
import { fontFamilies, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { DiffTriangle } from '@/ui/DiffTriangle';

/** How a number compares with the one it is compared to: a triangle and the difference, or a faint "=". */
export function DiffValue({ diff }: { diff: Diff }) {
  const colors = useColors();
  const { direction } = diff;
  return (
    <View accessible accessibilityLabel={diff.spoken} style={styles.row}>
      {direction === 'same' ? (
        <AppText variant="caption" color={colors.textFaint} style={styles.text}>
          =
        </AppText>
      ) : (
        <>
          <DiffTriangle direction={direction} />
          <AppText
            variant="caption"
            color={direction === 'up' ? colors.up : colors.danger}
            style={styles.text}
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
});
