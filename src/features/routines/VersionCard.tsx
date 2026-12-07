import { Pressable, StyleSheet, View } from 'react-native';

import type { RoutineVersionItem } from '@/db/repositories/routines';
import { formatDateTime } from '@/domain/dates';
import type { RoutineDraft } from '@/domain/routines/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { RoutineSnapshot } from './RoutineSnapshot';

type Props = {
  item: RoutineVersionItem;
  /** The routine as it was in this version, while the card is open; null while it is closed. */
  opened: RoutineDraft | null;
  onPress: () => void;
};

/**
 * One saved version in its own card (mockup 171): number with the tinted "atual" tag on the
 * current one, date and time, what changed, and the routine itself once opened.
 */
export function VersionCard({ item, opened, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View testID="version-card" style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: opened !== null }}
        onPress={onPress}
        style={({ pressed }) => [styles.header, pressed && styles.pressed]}
      >
        <View style={styles.line}>
          <View style={styles.name}>
            <AppText variant="number" style={styles.version}>
              {`Versão ${item.version}`}
            </AppText>
            {item.isCurrent ? (
              <View testID="version-current" style={styles.current}>
                <AppText variant="caption" color={colors.accent} style={styles.currentText}>
                  atual
                </AppText>
              </View>
            ) : null}
          </View>
          <AppText variant="caption" color={colors.textMuted}>
            {formatDateTime(item.createdAt)}
          </AppText>
        </View>
        {item.summary.map((sentence, index) => (
          <AppText key={index} variant="label" color={colors.textSecondary} style={styles.sentence}>
            {sentence}
          </AppText>
        ))}
      </Pressable>
      {opened ? <RoutineSnapshot routine={opened} /> : null}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      marginTop: spacing.sm,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    header: { minHeight: 48, gap: 5, paddingHorizontal: 14, paddingVertical: 12 },
    pressed: { backgroundColor: colors.surface2 },
    line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    name: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    current: {
      paddingHorizontal: 7,
      paddingVertical: 1,
      borderRadius: radius.sm,
      backgroundColor: colors.accentTile,
    },
    currentText: { fontFamily: fontFamilies.semiBold },
    version: { fontSize: 20, lineHeight: 24 },
    sentence: { fontFamily: fontFamilies.regular, lineHeight: 19 },
  });
