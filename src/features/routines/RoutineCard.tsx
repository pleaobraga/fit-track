import { Pressable, StyleSheet, View } from 'react-native';

import type { RoutineListItem } from '@/db/repositories/routines';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, typography, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import { RoutineGroups } from './RoutineGroups';

type Props = { item: RoutineListItem; onPress: () => void };

/** One routine of the list: name, variations, groups and how it repeats. Says nothing of when. */
export function RoutineCard({ item, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const icon = item.recurrenceType === 'rest_days' ? 'repeat' : 'calendar';
  return (
    <Pressable
      testID={`routine-card-${item.id}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.top}>
        <AppText variant="title" numberOfLines={1} style={styles.name}>
          {item.name}
        </AppText>
        {item.variationLabels.length > 1 ? (
          <View style={styles.chips}>
            {item.variationLabels.map((label) => (
              <View key={label} style={styles.chip}>
                <AppText variant="caption" color={colors.textSecondary}>
                  {label}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <RoutineGroups groups={item.groups} />
      <View style={styles.recurrence}>
        <Icon
          name={icon}
          size={17}
          color={colors.textSecondary}
          testID={`recurrence-icon-${icon}`}
        />
        <AppText variant="caption" color={colors.textSecondary}>
          {item.recurrenceText}
        </AppText>
      </View>
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    // Mockup: 16 radius for the card and 7 for the chips; the closest tokens are used.
    card: {
      minHeight: 44,
      marginTop: 10,
      paddingVertical: 14,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.xl,
      backgroundColor: colors.surface1,
    },
    pressed: { backgroundColor: colors.surface2 },
    top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    name: { flexShrink: 1, fontSize: 26, lineHeight: typography.title.lineHeight - 8 },
    chips: { flexDirection: 'row', gap: 5 },
    chip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.line2,
    },
    recurrence: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  });
