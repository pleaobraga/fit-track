import { Pressable, StyleSheet, View } from 'react-native';

import type { RoutineListItem } from '@/db/repositories/routines';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, typography, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { CutText } from '@/ui/CutText';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { Icon } from '@/ui/Icon';

import { RoutineGroups } from './RoutineGroups';

type Props = { item: RoutineListItem; onPress: () => void };

/**
 * One routine of the list (mockup 86 Option 1+): routine icon tile in surface0, wide title
 * without chevron, variation chips only when > 1 variation, muscle group tags, and a hairline
 * surface0 recurrence footer with coloured icon.
 */
export function RoutineCard({ item, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const icon = item.recurrenceType === 'rest_days' ? 'repeat' : 'calendar';
  const iconColor = item.recurrenceType === 'rest_days' ? colors.accent : colors.warmup;
  // Held, a cut name is shown whole (mockup 223).
  const whole = useCutFullText({ kind: 'routine', parts: { name: item.name, variation: null } });
  return (
    <Pressable
      testID={`routine-card-${item.id}`}
      accessibilityRole="button"
      onPress={onPress}
      onLongPress={whole.open}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.body}>
        <View style={styles.top}>
          <View style={styles.tile}>
            <Icon name="routines" size={18} color={colors.accent} />
          </View>
          <View style={styles.heading}>
            <CutText
              testID={`routine-name-${item.id}`}
              variant="title"
              numberOfLines={2}
              style={styles.name}
              onCutChange={whole.onCutChange}
            >
              {item.name}
            </CutText>
            {item.variationLabels.length > 1 ? (
              <View style={styles.chips}>
                {item.variationLabels.map((label) => (
                  <View key={label} style={styles.chip}>
                    <AppText variant="caption" color={colors.accent} style={styles.chipText}>
                      {label}
                    </AppText>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </View>
        <RoutineGroups groups={item.groups} />
      </View>
      <View style={styles.recurrence}>
        <Icon name={icon} size={15} color={iconColor} testID={`recurrence-icon-${icon}`} />
        <AppText variant="caption" color={colors.textSecondary} style={styles.recurrenceText}>
          {item.recurrenceText}
        </AppText>
      </View>
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      minHeight: 48,
      marginTop: 10,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    pressed: { backgroundColor: colors.surface2 },
    body: { padding: spacing.md, paddingBottom: 12 },
    top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    tile: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    heading: { flex: 1, gap: 4 },
    name: { fontSize: 24, lineHeight: typography.title.lineHeight - 10 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
    chip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.sm,
      backgroundColor: colors.accentTile,
    },
    chipText: { fontFamily: fontFamilies.semiBold },
    recurrence: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingHorizontal: spacing.md,
      paddingVertical: 9,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    recurrenceText: { flex: 1 },
  });
