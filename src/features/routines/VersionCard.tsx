import { Pressable, StyleSheet, View } from 'react-native';

import type { RoutineVersionItem } from '@/db/repositories/routines';
import { formatDateTime } from '@/domain/dates';
import type { RoutineDraft } from '@/domain/routines/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { RoutineSnapshot } from './RoutineSnapshot';

type Props = {
  item: RoutineVersionItem;
  /** The routine as it was in this version, while the card is open; null while it is closed. */
  opened: RoutineDraft | null;
  onPress: () => void;
};

/** One saved version: number, date and time, what changed, and the routine itself once opened. */
export function VersionCard({ item, opened, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.card}>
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
              <AppText variant="caption" color={colors.accent}>
                atual
              </AppText>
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
    card: { paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.line1 },
    header: { minHeight: 44, gap: 5 },
    pressed: { opacity: 0.8 },
    line: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
    name: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
    version: { fontSize: 20, lineHeight: 24 },
    sentence: { fontFamily: fontFamilies.regular, lineHeight: 19 },
  });
