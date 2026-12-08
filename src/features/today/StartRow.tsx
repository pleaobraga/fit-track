import { Pressable, StyleSheet, View } from 'react-native';

import type { StartOption } from '@/db/repositories/workoutQueries';
import { todayIsoDate } from '@/domain/dates';
import { relativeDayLabel } from '@/domain/planning/calendar';
import { formatEstimate } from '@/domain/workouts/estimate';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ReadWhole } from '@/ui/fullText/ReadWhole';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { Icon } from '@/ui/Icon';
import { RoutineTitle } from '@/ui/RoutineTitle';

type Props = {
  option: StartOption;
  /** The next day the routine is planned, as `yyyy-mm-dd`; none when it is not known. */
  nextDate?: string;
  /** Starts the routine; without it the card only informs, with no tap action or chevron. */
  onStart?: () => void;
};

/**
 * A routine in "Outras fichas" (mockup 76 v3 option 3): full tappable surface1 card
 * with the routine icon in a recessed surface0 tile, title, metadata and chevron.
 */
export function StartRow({ option, nextDate, onStart }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  // Cut, the name is shown whole on a long press of the card, or a tap on it when the card starts
  // nothing (mockup 223).
  const whole = useCutFullText({ kind: 'routine', parts: option.titleParts });
  const body = (
    <>
      <View style={styles.tile}>
        <Icon name="routines" size={18} color={colors.accent} />
      </View>
      <View style={styles.text}>
        <ReadWhole open={onStart ? undefined : whole.open}>
          <RoutineTitle
            testID={`start-title-${option.routineId}`}
            parts={option.titleParts}
            variant="heading"
            numberOfLines={1}
            tagWraps
            textStyle={styles.title}
            onCutChange={whole.onCutChange}
          />
        </ReadWhole>
        <View style={styles.estimate}>
          {nextDate ? (
            <View testID="next-day" style={styles.info}>
              <Icon name="calendar" size={13} color={colors.textMuted} />
              <AppText variant="caption" color={colors.textMuted}>
                {relativeDayLabel(nextDate, todayIsoDate())}
              </AppText>
            </View>
          ) : null}
          <View style={styles.info}>
            <Icon name="clock" size={13} color={colors.textMuted} />
            <AppText variant="caption" color={colors.textMuted}>
              {formatEstimate(option.estimatedSeconds)}
            </AppText>
          </View>
        </View>
      </View>
      {onStart ? <Icon name="chevron-right" size={18} color={colors.textMuted} /> : null}
    </>
  );

  if (!onStart) {
    return (
      <View testID={`start-row-${option.routineId}`} style={styles.card}>
        {body}
      </View>
    );
  }

  return (
    <Pressable
      testID={`start-row-${option.routineId}`}
      accessibilityRole="button"
      accessibilityLabel={`Começar ${option.title}`}
      onPress={onStart}
      onLongPress={whole.open}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      minHeight: 64,
      marginTop: spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.md,
      paddingVertical: 11,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    pressed: { backgroundColor: colors.surface2 },
    tile: {
      width: 42,
      height: 42,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: { flex: 1, gap: 2 },
    title: { fontFamily: fontFamilies.semiBold },
    estimate: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    info: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  });
