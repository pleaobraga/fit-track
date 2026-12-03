import { StyleSheet, View } from 'react-native';

import { ordinal } from '@/domain/analysis/position';
import { useColors } from '@/theme/ThemeProvider';
import { fontFamilies, radius } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

type Props = { position: number; changed?: boolean };

/** The position an exercise was done in, "1º"; darker when the row is one whose position changed (mockup 29, ".p"). */
export function PositionChip({ position, changed = false }: Props) {
  const colors = useColors();
  return (
    <View
      testID="position-chip"
      style={[styles.chip, { backgroundColor: changed ? colors.surface3 : colors.surface2 }]}
    >
      <AppText variant="caption" style={styles.text}>
        {ordinal(position)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  // 34 is the first column of the row's grid in the drawing.
  chip: {
    width: 34,
    height: 24,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontFamily: fontFamilies.semiBold },
});
