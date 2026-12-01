import { Pressable, StyleSheet, View } from 'react-native';

import type { StartOption } from '@/db/repositories/workoutQueries';
import { formatMinutes } from '@/domain/workouts/estimate';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

type Props = { option: StartOption; onStart: () => void };

/** A routine to start: the variation that comes next, the estimate and the round play button. */
export function StartRow({ option, onStart }: Props) {
  return (
    <View testID={`start-row-${option.routineId}`} style={styles.row}>
      <View style={styles.tile}>
        <Icon name="routines" size={20} color={colors.textSecondary} />
      </View>
      <View style={styles.text}>
        <AppText variant="title" numberOfLines={1} style={styles.title}>
          {option.title}
        </AppText>
        <View style={styles.estimate}>
          <Icon name="clock" size={14} color={colors.textMuted} />
          <AppText variant="caption" color={colors.textMuted}>
            {formatMinutes(option.estimatedSeconds)}
          </AppText>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Começar ${option.title}`}
        onPress={onStart}
        style={({ pressed }) => [styles.play, pressed && styles.pressed]}
      >
        <Icon name="play" size={18} color={colors.accent} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.line1,
  },
  tile: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    backgroundColor: colors.surface1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  title: { fontSize: 22, lineHeight: typography.title.lineHeight - 12 },
  estimate: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  play: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.surface1 },
});
