import { Pressable, StyleSheet, View } from 'react-native';

import type { StartOption } from '@/db/repositories/workoutQueries';
import { todayIsoDate } from '@/domain/dates';
import { relativeDayLabel } from '@/domain/planning/calendar';
import { formatMinutes } from '@/domain/workouts/estimate';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, typography, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

type Props = {
  option: StartOption;
  /** The next day the routine is planned, as `yyyy-mm-dd`; none when it is not known. */
  nextDate?: string;
  /** Starts the routine; without it the row only informs, with no play button. */
  onStart?: () => void;
};

/**
 * A routine to start: the variation that comes next, the day it is planned for (when known), the
 * estimate and the round play button (left out when there is nothing to start).
 */
export function StartRow({ option, nextDate, onStart }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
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
          {nextDate ? (
            <View testID="next-day" style={styles.info}>
              <Icon name="calendar" size={14} color={colors.textMuted} />
              <AppText variant="caption" color={colors.textMuted}>
                {relativeDayLabel(nextDate, todayIsoDate())}
              </AppText>
            </View>
          ) : null}
          <View style={styles.info}>
            <Icon name="clock" size={14} color={colors.textMuted} />
            <AppText variant="caption" color={colors.textMuted}>
              {formatMinutes(option.estimatedSeconds)}
            </AppText>
          </View>
        </View>
      </View>
      {onStart ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Começar ${option.title}`}
          onPress={onStart}
          style={({ pressed }) => [styles.play, pressed && styles.pressed]}
        >
          <Icon name="play" size={18} color={colors.accent} />
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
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
    estimate: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: 2 },
    info: { flexDirection: 'row', alignItems: 'center', gap: 5 },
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
